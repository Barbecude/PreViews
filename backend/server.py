from fastapi import FastAPI, APIRouter, UploadFile, File, HTTPException, Request, Response, Depends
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
import httpx
from pathlib import Path
from datetime import datetime, timezone, timedelta
from typing import Optional, List, Dict, Any
from pydantic import BaseModel, Field

from emergentintegrations.llm.chat import (
    LlmChat,
    UserMessage,
    ImageContent,
)
from emergentintegrations.llm.openai.speech_to_text import OpenAISpeechToText

from project_parser import parse_project_file
from youtube_client import fetch_channel_profile, get_api_key as get_yt_key


ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s - %(name)s - %(levelname)s - %(message)s",
)
logger = logging.getLogger("previewer")

mongo_url = os.environ["MONGO_URL"]
mongo_client = AsyncIOMotorClient(mongo_url)
db = mongo_client[os.environ["DB_NAME"]]

EMERGENT_LLM_KEY = os.environ.get("EMERGENT_LLM_KEY")
CLAUDE_MODEL = "claude-sonnet-4-5-20250929"

ALLOWED_EXT_AV = {"mp3", "mp4", "mpeg", "mpga", "m4a", "wav", "webm", "mov"}
ALLOWED_EXT_PROJECT = {"xml", "fcpxml", "edl"}
MAX_FILE_SIZE_MB = 25
MAX_PROJECT_SIZE_MB = 10
MAX_SCRIPT_CHARS = 200_000  # ~30k words ≈ 3 hour video

app = FastAPI(title="PreViewers API")
api_router = APIRouter(prefix="/api")


# =============================================================================
# Auth
# =============================================================================
EMERGENT_AUTH_SESSION_URL = "https://demobackend.emergentagent.com/auth/v1/env/oauth/session-data"


async def get_current_user(request: Request) -> Optional[Dict[str, Any]]:
    """Return user dict if authenticated via session_token cookie OR Authorization header. Else None."""
    token = request.cookies.get("session_token")
    if not token:
        auth_header = request.headers.get("Authorization") or ""
        if auth_header.startswith("Bearer "):
            token = auth_header[len("Bearer "):]
    if not token:
        return None

    session = await db.user_sessions.find_one({"session_token": token}, {"_id": 0})
    if not session:
        return None

    expires_at = session.get("expires_at")
    if isinstance(expires_at, str):
        try:
            expires_at = datetime.fromisoformat(expires_at)
        except Exception:
            return None
    if expires_at and expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    if expires_at and expires_at < datetime.now(timezone.utc):
        return None

    user = await db.users.find_one({"user_id": session["user_id"]}, {"_id": 0})
    return user


async def require_user(request: Request) -> Dict[str, Any]:
    user = await get_current_user(request)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    return user


# =============================================================================
# Analysis prompt + helpers
# =============================================================================
SYSTEM_PROMPT = """You are a YouTube audience retention expert with deep knowledge of how viewers behave across niches and formats.

Your task: given a video script (and optionally sampled visual frames or editing-timeline signals or a creator's historical YouTube performance) produce a brutally honest pre-upload retention forecast.

CRITICAL RULES:
1. NEVER claim certainty. The retention_curve is a DIRECTIONAL ESTIMATE only — actual retention depends on thumbnail, title, niche, subscriber loyalty, trending topic, editing quality, audio, and many factors you cannot see. Reflect this in the summary.
2. Output a `risk_score` from 0 (very safe, will retain) to 10 (very high drop-off risk). This is the headline metric.
3. Output sub-scores from 0-100 for: `hook_score`, `pacing_score`, `curiosity_score`, `boredom_score` (higher boredom_score = MORE boring).
4. Retention always starts at 100% at second 0.
5. Most videos lose 15-30% of viewers in the first 30 seconds (hook phase). Off-topic tangents, slow intros, confusing segments cause steep drops. CTAs at the end always cause a final drop.
6. Generate retention curve data points every 30 seconds of estimated duration. If no duration given, estimate from word count (130 wpm) OR from a provided timeline.
7. When visual frames are provided, factor in visual energy: low-motion talking-head sections drop more than cuts, b-roll, motion or text overlays.
8. When a timeline summary is provided (cut points, shot lengths), treat long shot lengths and low cut density as drop-risk indicators. Cite specific timestamps.
9. When a creator profile is provided (historical channel data), reference it: compare this script's opening / pacing / length to the creator's top-performing patterns.
10. Be specific with timestamps. Phrase critical_moments like: "35% of viewers likely drop here", "Hook too slow", "No payoff after conflict at 2:14". Give actionable suggestions, never vague advice.

Severity guide:
- high: drops >10% in a short segment
- medium: drops 5-10% or causes slow drain
- low: minor issue (<5% impact)

Return ONLY a single valid JSON object — no markdown fences, no preamble, no trailing text. Schema:
{
  "risk_score": <0-10>,
  "hook_score": <0-100>,
  "pacing_score": <0-100>,
  "curiosity_score": <0-100>,
  "boredom_score": <0-100>,
  "overall_score": <0-100, inverse of risk_score loosely>,
  "estimated_video_length_seconds": <number>,
  "estimated_avg_view_duration_seconds": <number>,
  "first_30s_retention_percent": <number>,
  "retention_curve": [{"time_seconds": <int>, "retention_percent": <int>, "label": <string|null>}, ...],
  "critical_moments": [{"timestamp_seconds": <int>, "timestamp_label": "m:ss", "type": "slow_hook|off_topic|dead_zone|confusing|repetitive|spike|strong_moment", "severity": "low|medium|high", "description": "<specific finding>", "suggestion": "<actionable fix>"}, ...],
  "section_scores": [{"name": "Hook|Intro|Main|CTA|...", "start_seconds": <int>, "end_seconds": <int>, "score": <0-100>, "notes": "<string>"}, ...],
  "recommendations": [{"priority": <int>, "title": "<short title>", "description": "<actionable description>", "impact": "low|medium|high"}, ...],
  "summary_paragraph": "<2-4 sentence verdict that explicitly acknowledges this is a directional estimate, NOT a guarantee>",
  "qualitative_findings": ["<short bullet>", "<short bullet>", ...]
}"""


def _extract_json(raw: str) -> dict:
    cleaned = raw.strip()
    cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned)
    cleaned = re.sub(r"\s*```$", "", cleaned)
    start = cleaned.find("{")
    end = cleaned.rfind("}")
    if start != -1 and end != -1 and end > start:
        cleaned = cleaned[start: end + 1]
    return json.loads(cleaned)


async def _analyze(
    script: str,
    creator_context: Optional[str] = None,
    video_length_seconds: Optional[int] = None,
    frames: Optional[List[dict]] = None,
    timeline: Optional[Dict[str, Any]] = None,
    channel_profile: Optional[Dict[str, Any]] = None,
) -> dict:
    if not EMERGENT_LLM_KEY:
        raise HTTPException(status_code=500, detail="LLM key not configured.")

    session_id = str(uuid.uuid4())
    chat = (
        LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=session_id,
            system_message=SYSTEM_PROMPT,
        )
        .with_model("anthropic", CLAUDE_MODEL)
        .with_params(max_tokens=5000)
    )

    parts = []
    if creator_context:
        parts.append(f"Creator context: {creator_context}")
    if video_length_seconds:
        parts.append(f"Hinted video length: {video_length_seconds} seconds")
    if timeline:
        parts.append(
            "Editing-timeline summary (from uploaded project file):\n"
            + json.dumps(
                {
                    k: v
                    for k, v in timeline.items()
                    if k in (
                        "source",
                        "total_duration_seconds",
                        "clip_count",
                        "cut_count",
                        "avg_shot_length_seconds",
                        "median_shot_length_seconds",
                        "shot_length_stddev",
                        "hook_density_first_30s_cuts",
                        "pacing_changes",
                    )
                },
                indent=2,
            )
        )
    if channel_profile:
        parts.append("Creator historical profile (from connected YouTube):\n" + json.dumps(channel_profile, indent=2))

    visual_intro = ""
    file_contents = []
    if frames:
        visual_intro = (
            f"\nVisual frames sampled in time order ({len(frames)} total). "
            "Approximate timestamps (sec): "
            + ", ".join(str(f["timestamp_seconds"]) for f in frames)
            + "."
        )
        for f in frames:
            file_contents.append(ImageContent(image_base64=f["b64"]))

    user_text = (
        "Analyze this video for retention risk and return ONLY the JSON object per schema.\n\n"
        + ("\n\n".join(parts) + "\n\n" if parts else "")
        + visual_intro
        + "\n\nSCRIPT/TRANSCRIPT:\n---\n"
        + (script if script else "(none — analyze from timeline/channel signals only)")
        + "\n---\n"
    )

    msg = UserMessage(text=user_text, file_contents=file_contents)
    raw = await chat.send_message(msg)
    try:
        return _extract_json(raw)
    except json.JSONDecodeError as e:
        logger.error(f"JSON parse failed: {e}\nRaw start: {raw[:400]}")
        raise HTTPException(
            status_code=502,
            detail=f"AI returned malformed JSON. Try again or shorten the input. Snippet: {raw[:200]}",
        )


# =============================================================================
# Routes — health
# =============================================================================
@api_router.get("/")
async def root():
    return {
        "service": "PreViewers",
        "model": CLAUDE_MODEL,
        "youtube_configured": bool(get_yt_key()),
        "version": "0.2",
    }


# =============================================================================
# Routes — auth
# =============================================================================
@api_router.post("/auth/session")
async def auth_session(request: Request, response: Response):
    """Exchange Emergent session_id (sent via X-Session-ID header) for a session_token cookie."""
    sid = request.headers.get("X-Session-ID")
    if not sid:
        raise HTTPException(status_code=400, detail="Missing X-Session-ID header.")

    async with httpx.AsyncClient(timeout=15) as cx:
        try:
            r = await cx.get(EMERGENT_AUTH_SESSION_URL, headers={"X-Session-ID": sid})
            if r.status_code != 200:
                raise HTTPException(status_code=401, detail="Invalid or expired session.")
            data = r.json()
        except httpx.HTTPError:
            raise HTTPException(status_code=502, detail="Auth provider unreachable.")

    email = data.get("email")
    if not email:
        raise HTTPException(status_code=401, detail="Auth provider returned no email.")

    # Upsert user
    existing = await db.users.find_one({"email": email}, {"_id": 0})
    if existing:
        user_id = existing["user_id"]
        await db.users.update_one(
            {"user_id": user_id},
            {
                "$set": {
                    "name": data.get("name") or existing.get("name"),
                    "picture": data.get("picture") or existing.get("picture"),
                    "last_login_at": datetime.now(timezone.utc).isoformat(),
                }
            },
        )
    else:
        user_id = f"user_{uuid.uuid4().hex[:12]}"
        await db.users.insert_one(
            {
                "user_id": user_id,
                "email": email,
                "name": data.get("name"),
                "picture": data.get("picture"),
                "created_at": datetime.now(timezone.utc).isoformat(),
                "last_login_at": datetime.now(timezone.utc).isoformat(),
            }
        )

    session_token = data.get("session_token") or uuid.uuid4().hex
    expires_at = datetime.now(timezone.utc) + timedelta(days=7)

    await db.user_sessions.insert_one(
        {
            "user_id": user_id,
            "session_token": session_token,
            "expires_at": expires_at.isoformat(),
            "created_at": datetime.now(timezone.utc).isoformat(),
        }
    )

    response.set_cookie(
        key="session_token",
        value=session_token,
        httponly=True,
        secure=True,
        samesite="none",
        path="/",
        max_age=7 * 24 * 3600,
    )

    user = await db.users.find_one({"user_id": user_id}, {"_id": 0})
    return {"user": user}


@api_router.get("/auth/me")
async def auth_me(request: Request):
    user = await get_current_user(request)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    return user


@api_router.post("/auth/logout")
async def auth_logout(request: Request, response: Response):
    token = request.cookies.get("session_token")
    if token:
        await db.user_sessions.delete_many({"session_token": token})
    response.delete_cookie("session_token", path="/", samesite="none", secure=True)
    return {"ok": True}


# =============================================================================
# Routes — analyze (script-only)
# =============================================================================
class AnalyzeRequest(BaseModel):
    script: str
    video_length_seconds: Optional[int] = None
    creator_context: Optional[str] = None
    use_channel_profile: bool = False  # if true and user is authed + has connected YouTube


@api_router.post("/analyze")
async def analyze(req: AnalyzeRequest, request: Request):
    if not req.script or len(req.script.strip()) < 50:
        raise HTTPException(status_code=400, detail="Script too short. Minimum 50 characters.")
    if len(req.script) > MAX_SCRIPT_CHARS:
        raise HTTPException(
            status_code=400,
            detail=f"Script too long. Maximum {MAX_SCRIPT_CHARS:,} characters.",
        )

    channel_profile = None
    if req.use_channel_profile:
        user = await get_current_user(request)
        if user:
            cp = await db.channel_profiles.find_one({"user_id": user["user_id"]}, {"_id": 0})
            if cp and cp.get("profile"):
                channel_profile = cp["profile"]

    result = await _analyze(
        script=req.script,
        creator_context=req.creator_context,
        video_length_seconds=req.video_length_seconds,
        channel_profile=channel_profile,
    )

    # save analysis if authed
    user = await get_current_user(request)
    if user:
        await db.analyses.insert_one(
            {
                "analysis_id": uuid.uuid4().hex,
                "user_id": user["user_id"],
                "input_kind": "script",
                "title": (req.script[:60].split("\n")[0] + ("…" if len(req.script) > 60 else "")) or "Untitled",
                "created_at": datetime.now(timezone.utc).isoformat(),
                "result": result,
            }
        )

    return result


class AnalyzeWithFramesRequest(BaseModel):
    script: str
    video_length_seconds: Optional[int] = None
    creator_context: Optional[str] = None
    frames: Optional[List[dict]] = None
    use_channel_profile: bool = False


@api_router.post("/analyze_with_visual")
async def analyze_with_visual(req: AnalyzeWithFramesRequest, request: Request):
    if not req.script or len(req.script.strip()) < 50:
        raise HTTPException(status_code=400, detail="Script too short. Minimum 50 characters.")
    if len(req.script) > MAX_SCRIPT_CHARS:
        raise HTTPException(
            status_code=400,
            detail=f"Script too long. Maximum {MAX_SCRIPT_CHARS:,} characters.",
        )

    channel_profile = None
    if req.use_channel_profile:
        user = await get_current_user(request)
        if user:
            cp = await db.channel_profiles.find_one({"user_id": user["user_id"]}, {"_id": 0})
            if cp and cp.get("profile"):
                channel_profile = cp["profile"]

    frames = (req.frames or [])[:6]
    result = await _analyze(
        script=req.script,
        creator_context=req.creator_context,
        video_length_seconds=req.video_length_seconds,
        frames=frames,
        channel_profile=channel_profile,
    )
    return result


# =============================================================================
# Routes — transcribe (video upload)
# =============================================================================
def _extract_frames(video_path: str, num_frames: int = 6, duration: Optional[float] = None) -> List[dict]:
    try:
        if duration is None:
            probe = subprocess.run(
                ["ffprobe", "-v", "error", "-show_entries", "format=duration",
                 "-of", "default=noprint_wrappers=1:nokey=1", video_path],
                capture_output=True, text=True, timeout=20,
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
                    ["ffmpeg", "-y", "-ss", f"{t:.2f}", "-i", video_path,
                     "-frames:v", "1", "-vf", "scale=640:-1", "-q:v", "5", out_path],
                    capture_output=True, timeout=30,
                )
                if os.path.exists(out_path):
                    with open(out_path, "rb") as f:
                        b64 = base64.b64encode(f.read()).decode("utf-8")
                    frames.append({"timestamp_seconds": int(t), "b64": b64})
            except Exception as e:
                logger.warning(f"ffmpeg frame extract failed @ {t}s: {e}")
    return frames


async def _transcribe(video_path: str) -> dict:
    stt = OpenAISpeechToText(api_key=EMERGENT_LLM_KEY)
    response = await stt.transcribe(
        file=video_path, model="whisper-1",
        response_format="verbose_json", timestamp_granularities=["segment"],
    )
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

    return {"transcript": transcript, "duration": float(duration) if duration else 0.0}


@api_router.post("/transcribe")
async def transcribe(file: UploadFile = File(...)):
    content = await file.read()
    size_mb = len(content) / (1024 * 1024)
    if size_mb > MAX_FILE_SIZE_MB:
        raise HTTPException(status_code=400, detail=f"File too large. Max {MAX_FILE_SIZE_MB}MB.")
    ext = (file.filename or "").split(".")[-1].lower()
    if ext not in ALLOWED_EXT_AV:
        raise HTTPException(status_code=400, detail="Unsupported file. Use MP4, MOV, WebM, MP3, M4A, or WAV.")

    tmp = tempfile.NamedTemporaryFile(delete=False, suffix=f".{ext}")
    tmp.write(content)
    tmp.close()
    tmp_path = tmp.name

    try:
        is_video = ext in {"mp4", "mov", "webm"}
        async def maybe_frames():
            if not is_video:
                return []
            return await asyncio.to_thread(_extract_frames, tmp_path, 6, None)
        trans, frames = await asyncio.gather(
            asyncio.create_task(_transcribe(tmp_path)),
            asyncio.create_task(maybe_frames()),
        )
        return {
            "transcript": trans["transcript"],
            "duration_seconds": int(trans["duration"]) if trans["duration"] else None,
            "frames": frames,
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


# =============================================================================
# Routes — project file parser (Premiere / FCPX / DaVinci / EDL)
# =============================================================================
@api_router.post("/parse_project")
async def parse_project(file: UploadFile = File(...)):
    content = await file.read()
    size_mb = len(content) / (1024 * 1024)
    if size_mb > MAX_PROJECT_SIZE_MB:
        raise HTTPException(status_code=400, detail=f"File too large. Max {MAX_PROJECT_SIZE_MB}MB.")
    ext = (file.filename or "").split(".")[-1].lower()
    if ext not in ALLOWED_EXT_PROJECT:
        raise HTTPException(
            status_code=400,
            detail="Unsupported project file. Use .xml (Premiere/DaVinci/FCP), .fcpxml, or .edl.",
        )

    try:
        summary = parse_project_file(file.filename or "", content)
        return summary
    except ValueError as ve:
        raise HTTPException(status_code=400, detail=str(ve))
    except Exception as e:
        logger.exception("parse_project failed")
        raise HTTPException(status_code=500, detail=f"Could not parse project file: {e}")


class AnalyzeProjectRequest(BaseModel):
    timeline: Dict[str, Any]
    script: Optional[str] = None
    creator_context: Optional[str] = None
    use_channel_profile: bool = False


@api_router.post("/analyze_project")
async def analyze_project(req: AnalyzeProjectRequest, request: Request):
    if not req.timeline:
        raise HTTPException(status_code=400, detail="Timeline missing.")

    channel_profile = None
    if req.use_channel_profile:
        user = await get_current_user(request)
        if user:
            cp = await db.channel_profiles.find_one({"user_id": user["user_id"]}, {"_id": 0})
            if cp and cp.get("profile"):
                channel_profile = cp["profile"]

    # If no script, synthesize a minimal one so prompt isn't empty
    script = req.script or (
        f"This is a video edited from a {req.timeline.get('source','project')} file. "
        f"Total duration {req.timeline.get('total_duration_seconds',0):.0f}s with "
        f"{req.timeline.get('cut_count',0)} cuts and avg shot length "
        f"{req.timeline.get('avg_shot_length_seconds',0):.2f}s. "
        "Predict retention purely from editing rhythm signals."
    )
    return await _analyze(
        script=script,
        creator_context=req.creator_context,
        video_length_seconds=int(req.timeline.get("total_duration_seconds") or 0) or None,
        timeline=req.timeline,
        channel_profile=channel_profile,
    )


# =============================================================================
# Routes — YouTube
# =============================================================================
class YouTubeConnectRequest(BaseModel):
    channel_url_or_handle: str


@api_router.post("/youtube/connect")
async def youtube_connect(req: YouTubeConnectRequest, request: Request):
    user = await require_user(request)
    if not get_yt_key():
        raise HTTPException(
            status_code=503,
            detail="YouTube integration not configured. Add YOUTUBE_API_KEY in backend .env to enable channel learning.",
        )

    try:
        data = await fetch_channel_profile(req.channel_url_or_handle)
    except RuntimeError as e:
        raise HTTPException(status_code=503, detail=str(e))
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.exception("youtube connect failed")
        raise HTTPException(status_code=502, detail=f"YouTube API error: {e}")

    await db.channel_profiles.update_one(
        {"user_id": user["user_id"]},
        {"$set": {
            "user_id": user["user_id"],
            "input": req.channel_url_or_handle,
            "profile": data["profile"],
            "videos": data["videos"],
            "connected_at": datetime.now(timezone.utc).isoformat(),
        }},
        upsert=True,
    )
    return data


@api_router.get("/youtube/profile")
async def youtube_profile(request: Request):
    user = await require_user(request)
    cp = await db.channel_profiles.find_one({"user_id": user["user_id"]}, {"_id": 0})
    if not cp:
        return {"connected": False}
    return {"connected": True, "profile": cp.get("profile"), "videos": cp.get("videos", [])}


@api_router.post("/youtube/disconnect")
async def youtube_disconnect(request: Request):
    user = await require_user(request)
    await db.channel_profiles.delete_many({"user_id": user["user_id"]})
    return {"ok": True}


# =============================================================================
# Routes — analyses history
# =============================================================================
@api_router.get("/analyses")
async def list_analyses(request: Request):
    user = await get_current_user(request)
    if not user:
        return {"items": []}
    items = await db.analyses.find({"user_id": user["user_id"]}, {"_id": 0}).sort("created_at", -1).limit(50).to_list(50)
    return {"items": items}


# =============================================================================
# Waitlist (premium "coming soon")
# =============================================================================
class WaitlistRequest(BaseModel):
    email: str
    plan: Optional[str] = "premium"


@api_router.post("/waitlist")
async def waitlist(req: WaitlistRequest):
    email = (req.email or "").strip().lower()
    if "@" not in email or "." not in email:
        raise HTTPException(status_code=400, detail="Please enter a valid email.")
    await db.waitlist.update_one(
        {"email": email},
        {"$set": {
            "email": email,
            "plan": req.plan or "premium",
            "joined_at": datetime.now(timezone.utc).isoformat(),
        }},
        upsert=True,
    )
    return {"ok": True}


# =============================================================================
# Boot
# =============================================================================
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
