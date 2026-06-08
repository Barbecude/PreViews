from fastapi import FastAPI, APIRouter, UploadFile, File, Form, HTTPException
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import json
import re
import uuid
import base64
import asyncio
import tempfile
import subprocess
import logging
from pathlib import Path
from typing import Optional, List
from pydantic import BaseModel, Field

from emergentintegrations.llm.chat import (
    LlmChat,
    UserMessage,
    ImageContent,
)
from emergentintegrations.llm.openai.speech_to_text import OpenAISpeechToText


ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s - %(name)s - %(levelname)s - %(message)s",
)
logger = logging.getLogger("previewer")

# Mongo (kept for parity, not required for v1 analysis flow)
mongo_url = os.environ["MONGO_URL"]
mongo_client = AsyncIOMotorClient(mongo_url)
db = mongo_client[os.environ["DB_NAME"]]

EMERGENT_LLM_KEY = os.environ.get("EMERGENT_LLM_KEY")
CLAUDE_MODEL = "claude-sonnet-4-5-20250929"

ALLOWED_TYPES = {
    "video/mp4",
    "video/webm",
    "video/quicktime",
    "audio/mpeg",
    "audio/mp3",
    "audio/mp4",
    "audio/wav",
    "audio/x-wav",
    "audio/webm",
}
ALLOWED_EXT = {"mp3", "mp4", "mpeg", "mpga", "m4a", "wav", "webm", "mov"}
MAX_FILE_SIZE_MB = 25

app = FastAPI(title="PreViewers API")
api_router = APIRouter(prefix="/api")


SYSTEM_PROMPT = """You are a YouTube audience retention expert with deep knowledge of how viewers behave across different niches and video formats.

Your task is to analyze a video script or transcript (and, when provided, sampled visual frames) and predict viewer retention patterns — simulating how a real YouTube audience would engage with this video if uploaded today.

You must return ONLY a valid JSON object matching the RetentionAnalysis schema. No preamble, no markdown fences, no explanation outside the JSON.

Rules for retention prediction:
1. Retention always starts at 100% at second 0.
2. Most videos lose 15-30% of viewers in the first 30 seconds (hook phase).
3. Flat retention (e.g., 60% to 58% over 2 minutes) is ideal. Sudden drops indicate a problem.
4. Off-topic tangents, slow intros, and confusing segments cause steep drops.
5. High-energy moments, reveals, jokes, or surprising information create spikes or plateau.
6. CTAs at the end always cause a final drop regardless of quality.
7. Generate retention curve data points every 30 seconds of estimated video duration.
8. If no duration is provided, estimate duration from word count (avg speaking pace: 130 words/minute).
9. When visual frames are provided, factor in visual energy: low-motion talking-head sections drop more than cuts, b-roll, motion or text overlays. Cite specific timestamps when visuals contribute to a drop.

Severity guide:
- high: drops viewer retention by >10% in a short segment
- medium: drops 5-10% or causes slow drain
- low: minor issue, <5% impact

Output JSON schema (return EXACTLY this shape):
{
  "overall_score": number 0-100,
  "estimated_video_length_seconds": number,
  "estimated_avg_view_duration_seconds": number,
  "first_30s_retention_percent": number,
  "retention_curve": [{"time_seconds": number, "retention_percent": number, "label": string|null}],
  "critical_moments": [{"timestamp_seconds": number, "timestamp_label": "m:ss", "type": "slow_hook|off_topic|dead_zone|confusing|repetitive|spike|strong_moment", "severity": "low|medium|high", "description": string, "suggestion": string}],
  "section_scores": [{"name": string, "start_seconds": number, "end_seconds": number, "score": number, "notes": string}],
  "recommendations": [{"priority": number, "title": string, "description": string, "impact": "low|medium|high"}],
  "summary_paragraph": string,
  "visual_notes": [{"timestamp_seconds": number, "observation": string}]
}

Be specific and brutal with timestamps. Give actionable suggestions, not vague advice.
Return ONLY the JSON object."""


def _extract_json(raw: str) -> dict:
    cleaned = raw.strip()
    cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned)
    cleaned = re.sub(r"\s*```$", "", cleaned)
    # find first { and last }
    start = cleaned.find("{")
    end = cleaned.rfind("}")
    if start != -1 and end != -1 and end > start:
        cleaned = cleaned[start : end + 1]
    return json.loads(cleaned)


class AnalyzeRequest(BaseModel):
    script: str
    video_length_seconds: Optional[int] = None
    creator_context: Optional[str] = None


def _extract_frames(video_path: str, num_frames: int = 6, duration: Optional[float] = None) -> List[dict]:
    """Extract evenly-spaced frames as base64 JPEG. Returns [{timestamp_seconds, b64}]."""
    # Probe duration if not provided
    try:
        if duration is None:
            probe = subprocess.run(
                [
                    "ffprobe",
                    "-v",
                    "error",
                    "-show_entries",
                    "format=duration",
                    "-of",
                    "default=noprint_wrappers=1:nokey=1",
                    video_path,
                ],
                capture_output=True,
                text=True,
                timeout=20,
            )
            duration = float(probe.stdout.strip() or 0)
    except Exception as e:
        logger.warning(f"ffprobe failed: {e}")
        duration = 0

    if not duration or duration <= 0:
        return []

    frames = []
    with tempfile.TemporaryDirectory() as tmpdir:
        for i in range(num_frames):
            t = (i + 0.5) * (duration / num_frames)
            out_path = os.path.join(tmpdir, f"frame_{i}.jpg")
            try:
                subprocess.run(
                    [
                        "ffmpeg",
                        "-y",
                        "-ss",
                        f"{t:.2f}",
                        "-i",
                        video_path,
                        "-frames:v",
                        "1",
                        "-vf",
                        "scale=640:-1",
                        "-q:v",
                        "5",
                        out_path,
                    ],
                    capture_output=True,
                    timeout=30,
                )
                if os.path.exists(out_path):
                    with open(out_path, "rb") as f:
                        b64 = base64.b64encode(f.read()).decode("utf-8")
                    frames.append({"timestamp_seconds": int(t), "b64": b64})
            except Exception as e:
                logger.warning(f"ffmpeg frame extract failed @ {t}s: {e}")
    return frames


async def _transcribe(video_path: str) -> dict:
    """Returns {transcript: string, segments: [{start,text}], duration: float}"""
    stt = OpenAISpeechToText(api_key=EMERGENT_LLM_KEY)
    response = await stt.transcribe(
        file=video_path,
        model="whisper-1",
        response_format="verbose_json",
        timestamp_granularities=["segment"],
    )

    # litellm returns either object or dict
    data = response if isinstance(response, dict) else getattr(response, "model_dump", lambda: response.__dict__)()
    segments = data.get("segments") or []
    duration = data.get("duration") or 0

    if segments:
        lines = []
        for seg in segments:
            start = seg.get("start", 0)
            text = (seg.get("text") or "").strip()
            m = int(start // 60)
            s = int(start % 60)
            lines.append(f"[{m}:{s:02d}] {text}")
        transcript = "\n".join(lines)
    else:
        transcript = data.get("text", "")

    return {
        "transcript": transcript,
        "segments": [{"start": s.get("start", 0), "text": s.get("text", "")} for s in segments],
        "duration": float(duration) if duration else 0.0,
    }


async def _analyze_with_claude(
    script: str,
    creator_context: Optional[str],
    video_length_seconds: Optional[int],
    frames: Optional[List[dict]] = None,
) -> dict:
    if not EMERGENT_LLM_KEY:
        raise HTTPException(status_code=500, detail="LLM key not configured.")

    session_id = str(uuid.uuid4())
    chat = LlmChat(
        api_key=EMERGENT_LLM_KEY,
        session_id=session_id,
        system_message=SYSTEM_PROMPT,
    ).with_model("anthropic", CLAUDE_MODEL).with_params(max_tokens=4096)

    parts = []
    if creator_context:
        parts.append(f"Creator context: {creator_context}")
    if video_length_seconds:
        parts.append(f"Estimated video length: {video_length_seconds} seconds")

    visual_intro = ""
    file_contents = []
    if frames:
        visual_intro = (
            f"\nVisual frames (sampled, {len(frames)} total) are provided in order. "
            "Their approximate timestamps in seconds are: "
            + ", ".join(str(f["timestamp_seconds"]) for f in frames)
            + ". Use them to assess visual energy and pacing."
        )
        for f in frames:
            file_contents.append(ImageContent(image_base64=f["b64"]))

    user_text = (
        "Analyze this video script/transcript and return a retention prediction.\n\n"
        + ("\n".join(parts) + "\n\n" if parts else "")
        + visual_intro
        + "\n\nSCRIPT/TRANSCRIPT:\n---\n"
        + script
        + "\n---\n\nReturn ONLY a JSON object matching the RetentionAnalysis schema."
    )

    user_msg = UserMessage(text=user_text, file_contents=file_contents)
    raw = await chat.send_message(user_msg)
    try:
        return _extract_json(raw)
    except json.JSONDecodeError as e:
        logger.error(f"JSON parse failed: {e}\nRaw start: {raw[:400]}")
        raise HTTPException(
            status_code=502,
            detail=f"Claude returned invalid JSON. First 300 chars: {raw[:300]}",
        )


@api_router.get("/")
async def root():
    return {"message": "PreViewers API", "model": CLAUDE_MODEL}


@api_router.post("/analyze")
async def analyze(req: AnalyzeRequest):
    if not req.script or len(req.script.strip()) < 50:
        raise HTTPException(status_code=400, detail="Script too short. Minimum 50 characters.")
    if len(req.script) > 50000:
        raise HTTPException(status_code=400, detail="Script too long. Maximum 50,000 characters.")

    result = await _analyze_with_claude(
        script=req.script,
        creator_context=req.creator_context,
        video_length_seconds=req.video_length_seconds,
    )
    return result


@api_router.post("/transcribe")
async def transcribe(file: UploadFile = File(...)):
    # Validate
    content = await file.read()
    size_mb = len(content) / (1024 * 1024)
    if size_mb > MAX_FILE_SIZE_MB:
        raise HTTPException(status_code=400, detail=f"File too large. Max {MAX_FILE_SIZE_MB}MB.")
    ext = (file.filename or "").split(".")[-1].lower()
    if ext not in ALLOWED_EXT:
        raise HTTPException(
            status_code=400,
            detail="Unsupported file type. Use MP4, MOV, WebM, MP3, M4A, or WAV.",
        )

    # Save to temp file
    suffix = f".{ext}"
    tmp = tempfile.NamedTemporaryFile(delete=False, suffix=suffix)
    tmp.write(content)
    tmp.close()
    tmp_path = tmp.name

    try:
        # Run transcription and frame extraction in parallel
        is_video = ext in {"mp4", "mov", "webm"}

        async def maybe_frames():
            if not is_video:
                return []
            return await asyncio.to_thread(_extract_frames, tmp_path, 6, None)

        trans_task = asyncio.create_task(_transcribe(tmp_path))
        frames_task = asyncio.create_task(maybe_frames())
        trans, frames = await asyncio.gather(trans_task, frames_task)

        return {
            "transcript": trans["transcript"],
            "duration_seconds": int(trans["duration"]) if trans["duration"] else None,
            "frames": frames,  # base64 images (kept server-side for follow-up analyze)
            "has_visual": bool(frames),
        }
    except HTTPException:
        raise
    except Exception as e:
        logger.exception("transcribe failed")
        raise HTTPException(status_code=500, detail=f"Transcription failed: {str(e)}")
    finally:
        try:
            os.unlink(tmp_path)
        except Exception:
            pass


class AnalyzeWithFramesRequest(BaseModel):
    script: str
    video_length_seconds: Optional[int] = None
    creator_context: Optional[str] = None
    frames: Optional[List[dict]] = None  # [{timestamp_seconds, b64}]


@api_router.post("/analyze_with_visual")
async def analyze_with_visual(req: AnalyzeWithFramesRequest):
    if not req.script or len(req.script.strip()) < 50:
        raise HTTPException(status_code=400, detail="Script too short. Minimum 50 characters.")
    if len(req.script) > 50000:
        raise HTTPException(status_code=400, detail="Script too long. Maximum 50,000 characters.")

    frames = req.frames or []
    # cap frames to 6 to avoid token blowups
    frames = frames[:6]
    result = await _analyze_with_claude(
        script=req.script,
        creator_context=req.creator_context,
        video_length_seconds=req.video_length_seconds,
        frames=frames,
    )
    return result


app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get("CORS_ORIGINS", "*").split(","),
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("shutdown")
async def shutdown_db_client():
    mongo_client.close()
