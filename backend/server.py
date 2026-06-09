from fastapi import FastAPI, APIRouter, UploadFile, File, HTTPException, Request, Response
from fastapi.responses import RedirectResponse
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
import secrets
import httpx
import time
from pathlib import Path
from datetime import datetime, timezone, timedelta
from typing import Optional, List, Dict, Any
from pydantic import BaseModel

from emergentintegrations.llm.chat import (
    LlmChat,
    UserMessage,
    ImageContent,
)
from emergentintegrations.llm.openai.speech_to_text import OpenAISpeechToText

from project_parser import parse_project_file
from youtube_client import fetch_channel_profile as fetch_public_channel_profile, get_api_key as get_yt_key
from youtube_oauth import (
    build_auth_url,
    exchange_code,
    refresh_token as oauth_refresh_token,
    revoke_token as oauth_revoke,
    build_authed_profile,
    is_oauth_configured,
)


ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(name)s - %(levelname)s - %(message)s")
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
MAX_SCRIPT_CHARS = 200_000

# In-memory upload cache (1-hour TTL) so frames never round-trip through the browser
_UPLOAD_CACHE: Dict[str, Dict[str, Any]] = {}
_UPLOAD_TTL_SEC = 3600


def _cache_put(kind: str, data: Dict[str, Any]) -> str:
    upload_id = uuid.uuid4().hex[:16]
    _UPLOAD_CACHE[upload_id] = {"kind": kind, "data": data, "expires_at": time.time() + _UPLOAD_TTL_SEC}
    return upload_id


def _cache_get(upload_id: str, kind: str) -> Optional[Dict[str, Any]]:
    if not upload_id:
        return None
    entry = _UPLOAD_CACHE.get(upload_id)
    if not entry or entry["expires_at"] < time.time():
        _UPLOAD_CACHE.pop(upload_id, None)
        return None
    if entry["kind"] != kind:
        return None
    return entry["data"]


def _cache_cleanup() -> None:
    now = time.time()
    expired = [k for k, v in _UPLOAD_CACHE.items() if v["expires_at"] < now]
    for k in expired:
        _UPLOAD_CACHE.pop(k, None)


app = FastAPI(title="PreViewers API")
api_router = APIRouter(prefix="/api")


# =============================================================================
# Auth helpers
# =============================================================================
EMERGENT_AUTH_SESSION_URL = "https://demobackend.emergentagent.com/auth/v1/env/oauth/session-data"


async def get_current_user(request: Request) -> Optional[Dict[str, Any]]:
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
    return await db.users.find_one({"user_id": session["user_id"]}, {"_id": 0})


async def require_user(request: Request) -> Dict[str, Any]:
    user = await get_current_user(request)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    return user


# =============================================================================
# Analysis prompt
# =============================================================================
SYSTEM_PROMPT = """You are a YouTube audience retention expert with deep knowledge of how viewers behave across niches and formats.

Your task: given any combination of signals — a script, sampled visual frames, an editor timeline, and/or a creator's real YouTube channel analytics — produce a brutally honest pre-upload retention forecast.

CRITICAL RULES:
1. NEVER claim certainty. The retention_curve is a DIRECTIONAL ESTIMATE only. Actual retention depends on thumbnail, title, niche, subscriber loyalty, trending topic, editing, audio, and many factors you cannot see. Reflect this in the summary.
2. Output a `risk_score` from 0 (safe, will retain) to 10 (high drop-off risk). This is the headline metric.
3. Output sub-scores 0-100: `hook_score`, `pacing_score`, `curiosity_score`, `boredom_score` (higher boredom = MORE boring).
4. Retention always starts at 100% at second 0.
5. Most videos lose 15-30% of viewers in the first 30 seconds. Off-topic tangents, slow intros, confusing segments cause steep drops. CTAs at the end always cause a final drop.
6. Generate retention curve data points every 30 seconds of estimated duration. Estimate from word count (130 wpm) or timeline if no duration given.
7. When visual frames are provided, factor visual energy: low-motion talking-head sections drop more than cuts/b-roll/motion/text overlays.
8. When a timeline summary is provided (cut points, shot lengths), treat long shot lengths and low cut density as drop-risk indicators. Cite specific timestamps.
9. When a creator profile WITH REAL ANALYTICS is provided (has_real_analytics=true), use REAL retention curves and CTR from their top videos as the baseline. Predict THIS script against THEIR actual data. State your prediction as "vs your last N videos which averaged X%". This is the most accurate mode.
10. When multiple signals are combined, explicitly mention which signals you used in the summary.
11. Be specific with timestamps. Phrase critical_moments like: "35% of viewers likely drop here", "Hook too slow", "No payoff after conflict at 2:14". Give actionable suggestions, never vague advice.

Severity guide: high = >10% drop in short segment, medium = 5-10%, low = <5%.

Return ONLY a single valid JSON object — no markdown fences, no preamble. Schema:
{
  "risk_score": <0-10>,
  "hook_score": <0-100>,
  "pacing_score": <0-100>,
  "curiosity_score": <0-100>,
  "boredom_score": <0-100>,
  "overall_score": <0-100>,
  "estimated_video_length_seconds": <number>,
  "estimated_avg_view_duration_seconds": <number>,
  "first_30s_retention_percent": <number>,
  "retention_curve": [{"time_seconds": <int>, "retention_percent": <int>, "label": <string|null>}, ...],
  "critical_moments": [{"timestamp_seconds": <int>, "timestamp_label": "m:ss", "type": "slow_hook|off_topic|dead_zone|confusing|repetitive|spike|strong_moment", "severity": "low|medium|high", "description": <string>, "suggestion": <string>}, ...],
  "section_scores": [{"name": <string>, "start_seconds": <int>, "end_seconds": <int>, "score": <0-100>, "notes": <string>}, ...],
  "recommendations": [{"priority": <int>, "title": <string>, "description": <string>, "impact": "low|medium|high"}, ...],
  "summary_paragraph": <string referencing this is a directional estimate>,
  "qualitative_findings": [<string>, ...],
  "signals_used": [<string>, ...]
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
    script: Optional[str] = None,
    creator_context: Optional[str] = None,
    video_length_seconds: Optional[int] = None,
    frames: Optional[List[dict]] = None,
    timeline: Optional[Dict[str, Any]] = None,
    channel_profile: Optional[Dict[str, Any]] = None,
    signals_used: Optional[List[str]] = None,
) -> dict:
    if not EMERGENT_LLM_KEY:
        raise HTTPException(status_code=500, detail="LLM key not configured.")

    chat = (
        LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=uuid.uuid4().hex,
            system_message=SYSTEM_PROMPT,
        )
        .with_model("anthropic", CLAUDE_MODEL)
        .with_params(max_tokens=5000)
    )

    parts = []
    if signals_used:
        parts.append(f"Signals available for this analysis: {', '.join(signals_used)}.")
    if creator_context:
        parts.append(f"Creator context: {creator_context}")
    if video_length_seconds:
        parts.append(f"Hinted video length: {video_length_seconds} seconds")
    if timeline:
        # only the most useful timeline summary keys
        keep = {
            k: timeline.get(k)
            for k in (
                "source", "total_duration_seconds", "clip_count", "cut_count",
                "avg_shot_length_seconds", "median_shot_length_seconds",
                "shot_length_stddev", "hook_density_first_30s_cuts", "pacing_changes",
            )
            if timeline.get(k) is not None
        }
        parts.append("Editing-timeline summary:\n" + json.dumps(keep, indent=2))
    if channel_profile:
        parts.append("Creator's REAL channel analytics:\n" + json.dumps(channel_profile, indent=2))

    visual_intro = ""
    file_contents = []
    if frames:
        visual_intro = (
            f"\nVisual frames sampled in time order ({len(frames)} total). "
            "Timestamps (sec): " + ", ".join(str(f["timestamp_seconds"]) for f in frames) + "."
        )
        for f in frames:
            file_contents.append(ImageContent(image_base64=f["b64"]))

    user_text = (
        "Analyze the following for retention risk. Return ONLY the JSON object per schema.\n\n"
        + ("\n\n".join(parts) + "\n\n" if parts else "")
        + visual_intro
        + ("\n\nSCRIPT/TRANSCRIPT:\n---\n" + script + "\n---\n" if script else "\n\n(No script provided. Analyze from timeline / channel signals.)\n")
    )

    msg = UserMessage(text=user_text, file_contents=file_contents)
    raw = await chat.send_message(msg)
    try:
        return _extract_json(raw)
    except (json.JSONDecodeError, ValueError) as e:
        logger.error(f"JSON parse failed: {e}\nRaw start: {raw[:400]}")
        raise HTTPException(
            status_code=502,
            detail=f"AI returned malformed JSON. Try again. Snippet: {raw[:200]}",
        )


# =============================================================================
# Routes — health
# =============================================================================
@api_router.get("/")
async def root():
    return {
        "service": "PreViewers",
        "model": CLAUDE_MODEL,
        "youtube_data_api_configured": bool(get_yt_key()),
        "youtube_oauth_configured": is_oauth_configured(),
        "version": "0.3",
    }


# =============================================================================
# Routes — auth (Emergent Google sign-in)
# =============================================================================
@api_router.post("/auth/session")
async def auth_session(request: Request, response: Response):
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

    existing = await db.users.find_one({"email": email}, {"_id": 0})
    if existing:
        user_id = existing["user_id"]
        await db.users.update_one(
            {"user_id": user_id},
            {"$set": {
                "name": data.get("name") or existing.get("name"),
                "picture": data.get("picture") or existing.get("picture"),
                "last_login_at": datetime.now(timezone.utc).isoformat(),
            }},
        )
    else:
        user_id = f"user_{uuid.uuid4().hex[:12]}"
        await db.users.insert_one({
            "user_id": user_id,
            "email": email,
            "name": data.get("name"),
            "picture": data.get("picture"),
            "created_at": datetime.now(timezone.utc).isoformat(),
            "last_login_at": datetime.now(timezone.utc).isoformat(),
        })

    session_token = data.get("session_token") or uuid.uuid4().hex
    expires_at = datetime.now(timezone.utc) + timedelta(days=7)
    await db.user_sessions.insert_one({
        "user_id": user_id,
        "session_token": session_token,
        "expires_at": expires_at.isoformat(),
        "created_at": datetime.now(timezone.utc).isoformat(),
    })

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
# Routes — YouTube OAuth (real Analytics access)
# =============================================================================
@api_router.get("/oauth/youtube/auth")
async def oauth_yt_start(request: Request):
    user = await require_user(request)
    if not is_oauth_configured():
        raise HTTPException(
            status_code=503,
            detail="YouTube OAuth not configured on the server. Set GOOGLE_OAUTH_CLIENT_ID, GOOGLE_OAUTH_CLIENT_SECRET, and APP_PUBLIC_URL in backend .env.",
        )
    state = secrets.token_urlsafe(24)
    await db.oauth_states.insert_one({
        "state": state,
        "user_id": user["user_id"],
        "created_at": datetime.now(timezone.utc).isoformat(),
    })
    return {"auth_url": build_auth_url(state)}


@api_router.get("/oauth/youtube/callback")
async def oauth_yt_callback(code: Optional[str] = None, state: Optional[str] = None, error: Optional[str] = None):
    public_url = os.environ.get("APP_PUBLIC_URL", "").rstrip("/")
    if error:
        return RedirectResponse(url=f"{public_url}/?yt_oauth=error&reason={error}")
    if not code or not state:
        return RedirectResponse(url=f"{public_url}/?yt_oauth=error&reason=missing_params")

    state_doc = await db.oauth_states.find_one({"state": state}, {"_id": 0})
    if not state_doc:
        return RedirectResponse(url=f"{public_url}/?yt_oauth=error&reason=invalid_state")
    await db.oauth_states.delete_many({"state": state})

    user_id = state_doc["user_id"]
    try:
        tokens = await exchange_code(code)
    except Exception:
        logger.exception("token exchange failed")
        return RedirectResponse(url=f"{public_url}/?yt_oauth=error&reason=token_exchange_failed")

    expires_in = int(tokens.get("expires_in") or 3600)
    expires_at = datetime.now(timezone.utc) + timedelta(seconds=expires_in - 60)
    await db.channel_oauth.update_one(
        {"user_id": user_id},
        {"$set": {
            "user_id": user_id,
            "access_token": tokens.get("access_token"),
            "refresh_token": tokens.get("refresh_token"),
            "scope": tokens.get("scope"),
            "expires_at": expires_at.isoformat(),
            "connected_at": datetime.now(timezone.utc).isoformat(),
        }},
        upsert=True,
    )

    # Kick off profile build asynchronously so the user lands on a page that already has data
    try:
        access_token = tokens.get("access_token")
        if access_token:
            data = await build_authed_profile(access_token)
            await db.channel_profiles.update_one(
                {"user_id": user_id},
                {"$set": {
                    "user_id": user_id,
                    "profile": data["profile"],
                    "videos": data["videos"],
                    "updated_at": datetime.now(timezone.utc).isoformat(),
                    "source": "oauth",
                }},
                upsert=True,
            )
    except Exception as e:
        logger.warning(f"initial profile fetch failed: {e}")

    return RedirectResponse(url=f"{public_url}/?yt_oauth=success")


async def _get_valid_access_token(user_id: str) -> Optional[str]:
    doc = await db.channel_oauth.find_one({"user_id": user_id}, {"_id": 0})
    if not doc:
        return None
    expires_at = doc.get("expires_at")
    if isinstance(expires_at, str):
        try:
            expires_at = datetime.fromisoformat(expires_at)
        except Exception:
            expires_at = None
    if expires_at and expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)

    if expires_at and expires_at > datetime.now(timezone.utc):
        return doc.get("access_token")

    # Refresh
    refresh = doc.get("refresh_token")
    if not refresh:
        return None
    try:
        new_tokens = await oauth_refresh_token(refresh)
    except Exception as e:
        logger.warning(f"refresh failed: {e}")
        return None
    expires_in = int(new_tokens.get("expires_in") or 3600)
    new_expires = datetime.now(timezone.utc) + timedelta(seconds=expires_in - 60)
    await db.channel_oauth.update_one(
        {"user_id": user_id},
        {"$set": {
            "access_token": new_tokens.get("access_token"),
            "expires_at": new_expires.isoformat(),
        }},
    )
    return new_tokens.get("access_token")


@api_router.post("/youtube/refresh")
async def youtube_refresh(request: Request):
    """Re-pull channel + analytics now (e.g., user uploaded new videos)."""
    user = await require_user(request)
    access_token = await _get_valid_access_token(user["user_id"])
    if not access_token:
        raise HTTPException(status_code=401, detail="YouTube not connected.")
    try:
        data = await build_authed_profile(access_token)
    except Exception as e:
        logger.exception("youtube refresh failed")
        raise HTTPException(status_code=502, detail=f"YouTube error: {e}")
    await db.channel_profiles.update_one(
        {"user_id": user["user_id"]},
        {"$set": {
            "user_id": user["user_id"],
            "profile": data["profile"],
            "videos": data["videos"],
            "updated_at": datetime.now(timezone.utc).isoformat(),
            "source": "oauth",
        }},
        upsert=True,
    )
    return data


@api_router.get("/youtube/profile")
async def youtube_profile(request: Request):
    user = await require_user(request)
    cp = await db.channel_profiles.find_one({"user_id": user["user_id"]}, {"_id": 0})
    if not cp:
        return {"connected": False, "oauth_configured": is_oauth_configured()}
    return {
        "connected": True,
        "source": cp.get("source", "public"),
        "profile": cp.get("profile"),
        "videos": cp.get("videos", []),
        "updated_at": cp.get("updated_at"),
    }


@api_router.post("/youtube/disconnect")
async def youtube_disconnect(request: Request):
    user = await require_user(request)
    doc = await db.channel_oauth.find_one({"user_id": user["user_id"]}, {"_id": 0})
    if doc and doc.get("refresh_token"):
        await oauth_revoke(doc["refresh_token"])
    await db.channel_oauth.delete_many({"user_id": user["user_id"]})
    await db.channel_profiles.delete_many({"user_id": user["user_id"]})
    return {"ok": True}


class YouTubePublicConnectRequest(BaseModel):
    channel_url_or_handle: str


@api_router.post("/youtube/connect")
async def youtube_connect_public(req: YouTubePublicConnectRequest, request: Request):
    """Legacy path: connect a public channel by URL/handle using a server API key. No real analytics."""
    user = await require_user(request)
    if not get_yt_key():
        raise HTTPException(
            status_code=503,
            detail="Public YouTube API key not configured. For REAL analytics, use 'Connect with Google' instead.",
        )
    try:
        data = await fetch_public_channel_profile(req.channel_url_or_handle)
    except RuntimeError as e:
        raise HTTPException(status_code=503, detail=str(e))
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.exception("youtube public connect failed")
        raise HTTPException(status_code=502, detail=f"YouTube API error: {e}")
    await db.channel_profiles.update_one(
        {"user_id": user["user_id"]},
        {"$set": {
            "user_id": user["user_id"],
            "input": req.channel_url_or_handle,
            "profile": data["profile"],
            "videos": data["videos"],
            "connected_at": datetime.now(timezone.utc).isoformat(),
            "source": "public",
        }},
        upsert=True,
    )
    return {"profile": data["profile"], "videos": data["videos"], "source": "public"}


# =============================================================================
# Routes — uploads (frames stored server-side, return upload_id)
# =============================================================================
def _extract_frames(video_path: str, num_frames: int = 4, duration: Optional[float] = None) -> List[dict]:
    """Extract evenly-spaced JPEG frames. Lower count/quality than before to keep memory small."""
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
                     "-frames:v", "1", "-vf", "scale=480:-1", "-q:v", "7", out_path],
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
    _cache_cleanup()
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
            return await asyncio.to_thread(_extract_frames, tmp_path, 4, None)

        trans, frames = await asyncio.gather(
            asyncio.create_task(_transcribe(tmp_path)),
            asyncio.create_task(maybe_frames()),
        )

        upload_id = _cache_put("video", {
            "transcript": trans["transcript"],
            "duration": trans["duration"],
            "frames": frames,
        })

        return {
            "upload_id": upload_id,
            "transcript": trans["transcript"],
            "duration_seconds": int(trans["duration"]) if trans["duration"] else None,
            "frame_count": len(frames),
            "has_visual": bool(frames),
            "filename": file.filename,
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


@api_router.post("/parse_project")
async def parse_project(file: UploadFile = File(...)):
    _cache_cleanup()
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
    except ValueError as ve:
        raise HTTPException(status_code=400, detail=str(ve))
    except Exception as e:
        logger.exception("parse_project failed")
        raise HTTPException(status_code=500, detail=f"Could not parse project file: {e}")

    upload_id = _cache_put("project", {"timeline": summary, "filename": file.filename})
    return {"upload_id": upload_id, "timeline": summary, "filename": file.filename}


# =============================================================================
# Routes — unified analyze (the only endpoint the client needs)
# =============================================================================
class UnifiedAnalyzeRequest(BaseModel):
    script: Optional[str] = None
    creator_context: Optional[str] = None
    video_upload_id: Optional[str] = None  # from /api/transcribe
    project_upload_id: Optional[str] = None  # from /api/parse_project
    use_channel_profile: bool = False
    title: Optional[str] = None


@api_router.post("/analyze")
async def analyze(req: UnifiedAnalyzeRequest, request: Request):
    signals: List[str] = []
    script = (req.script or "").strip() or None
    frames = None
    timeline = None
    channel_profile = None
    video_length = None

    # Video signal
    if req.video_upload_id:
        video_data = _cache_get(req.video_upload_id, "video")
        if not video_data:
            raise HTTPException(status_code=400, detail="Video upload expired or invalid. Re-upload.")
        frames = video_data.get("frames") or None
        if not script:
            script = video_data.get("transcript")
        video_length = int(video_data.get("duration") or 0) or None
        signals.append("Video transcript + sampled frames")

    # Project file signal
    if req.project_upload_id:
        project_data = _cache_get(req.project_upload_id, "project")
        if not project_data:
            raise HTTPException(status_code=400, detail="Project upload expired or invalid. Re-upload.")
        timeline = project_data.get("timeline")
        if timeline and not video_length:
            video_length = int(timeline.get("total_duration_seconds") or 0) or None
        signals.append("Editor timeline (cuts, shot lengths, pacing)")

    # Channel profile signal
    user = await get_current_user(request)
    if req.use_channel_profile and user:
        cp = await db.channel_profiles.find_one({"user_id": user["user_id"]}, {"_id": 0})
        if cp and cp.get("profile"):
            channel_profile = cp["profile"]
            if channel_profile.get("has_real_analytics"):
                signals.append("Real channel analytics (audience retention, CTR)")
            else:
                signals.append("Public channel patterns (titles, durations, views)")

    if script:
        signals.append("Script")

    # Need at least ONE signal to analyze (script OR timeline OR channel)
    if not script and not timeline and not channel_profile:
        raise HTTPException(
            status_code=400,
            detail="Provide at least one signal: a script, an editor file, or connect your channel.",
        )

    if script and len(script) < 50:
        raise HTTPException(status_code=400, detail="Script too short. Minimum 50 characters.")
    if script and len(script) > MAX_SCRIPT_CHARS:
        raise HTTPException(status_code=400, detail=f"Script too long. Max {MAX_SCRIPT_CHARS:,} characters.")

    result = await _analyze(
        script=script,
        creator_context=req.creator_context,
        video_length_seconds=video_length,
        frames=frames,
        timeline=timeline,
        channel_profile=channel_profile,
        signals_used=signals,
    )

    # Persist if authed
    if user:
        await db.analyses.insert_one({
            "analysis_id": uuid.uuid4().hex,
            "user_id": user["user_id"],
            "title": req.title or (script[:80] if script else "Untitled analysis"),
            "signals": signals,
            "created_at": datetime.now(timezone.utc).isoformat(),
            "result": result,
        })

    # Include signals_used in result for UI display
    result.setdefault("signals_used", signals)
    return result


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
# Waitlist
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
