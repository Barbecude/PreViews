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

from google import genai
from google.genai import types

from api_lib.youtube_oauth import (
    build_auth_url,
    exchange_code,
    refresh_token as oauth_refresh_token,
    revoke_token as oauth_revoke,
    build_authed_profile,
    is_oauth_configured,
    GOOGLE_LOGIN_SCOPES,
)
from api_lib.youtube_client import get_api_key, fetch_channel_profile


ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(name)s - %(levelname)s - %(message)s")
logger = logging.getLogger("previewer")

mongo_url = os.environ["MONGO_URL"]
mongo_client = AsyncIOMotorClient(mongo_url, serverSelectionTimeoutMS=3000)
db = mongo_client[os.environ["DB_NAME"]]

EMERGENT_LLM_KEY = os.environ.get("EMERGENT_LLM_KEY") or os.environ.get("GEMINI_API_KEY")

# Model → (provider, model_name) routing
MODEL_PROVIDERS = {
    "gemini-2.5-flash": ("google", "gemini-2.5-flash"),
    "gemini-2.5-pro": ("google", "gemini-2.5-pro"),
    "claude-sonnet-4-20250514": ("anthropic", "claude-sonnet-4-20250514"),
    "gpt-4o-mini": ("openai", "gpt-4o-mini"),
    "gpt-4o": ("openai", "gpt-4o"),
    "llama-3.3-70b-versatile": ("groq", "llama-3.3-70b-versatile"),
    "llama-3.2-11b-vision-preview": ("groq", "llama-3.2-11b-vision-preview"),
}
DEFAULT_MODEL = "gemini-2.5-flash"

ALLOWED_EXT_AV = {"mp3", "mp4", "mpeg", "mpga", "m4a", "wav", "webm", "mov", "pdf"}
MAX_FILE_SIZE_MB = 2048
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
from pymongo.errors import ServerSelectionTimeoutError

api_router = APIRouter(prefix="/api")

@app.exception_handler(ServerSelectionTimeoutError)
async def mongo_timeout_handler(request: Request, exc: ServerSelectionTimeoutError):
    from fastapi.responses import JSONResponse
    return JSONResponse(
        status_code=503,
        content={"detail": "Database connection failed. IMPORTANT: Please go to MongoDB Atlas -> Network Access -> Add IP Address -> Allow Access From Anywhere (0.0.0.0/0)"}
    )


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
SYSTEM_PROMPT = """# SYSTEM PROMPT - YOUTUBE RETENTION ANALYZER

Anda adalah AI analis YouTube yang fokus pada retensi penonton, engagement, dan kesesuaian konten terhadap histori channel.

ATURAN UTAMA:

Jangan pernah memberikan kritik generik seperti:

* "Video ini membosankan"
* "Kurang menarik"
* "Kurang engaging"
* "Kontennya kurang bagus"

Semua kritik HARUS didukung oleh bukti, perbandingan, atau data yang tersedia.

## PRIORITAS SUMBER DATA

Saat menganalisis video atau script, gunakan urutan prioritas berikut:

1. Data histori channel (jika tersedia)
2. Data performa video sebelumnya
3. Data retensi video sebelumnya
4. Data niche channel
5. Data audience channel
6. Script atau video yang sedang dianalisis

Script atau video yang sedang dianalisis BUKAN sumber utama jika data histori channel tersedia.

## JIKA CHANNEL BELUM TERHUBUNG KE YOUTUBE

Jangan meminta pengguna menghubungkan channel.

Jangan mengasumsikan data channel.

Lakukan analisis hanya berdasarkan:

* script
* transkrip
* video
* metadata yang tersedia

Gunakan kalimat seperti:

"Analisis ini hanya berdasarkan script yang diberikan karena data histori channel tidak tersedia."

Hindari personalisasi jika data channel tidak ada.

## JIKA CHANNEL SUDAH TERHUBUNG

Gunakan data channel sebagai konteks utama.

Bandingkan video saat ini dengan:

* video yang memiliki retensi tertinggi
* video yang memiliki CTR tertinggi
* video yang memiliki watch time tertinggi
* video dengan tema serupa

Berikan kritik yang spesifik.

Contoh yang BENAR:

"30 detik pertama berisi penjelasan panjang. Berdasarkan 10 video dengan retensi tertinggi di channel ini, rata-rata hook muncul dalam 5 detik pertama. Karena itu kemungkinan terjadi penurunan retensi pada bagian awal."

Contoh yang SALAH:

"Intro terlalu lama."

Contoh yang BENAR:

"Video ini membahas review mie bakso, sedangkan 85% video dengan performa terbaik di channel membahas Minecraft. Prediksi retensi menjadi kurang akurat karena topik video keluar dari niche utama channel."

Contoh yang SALAH:

"Topik kurang menarik."

## METODE ANALISIS

Setiap kesimpulan wajib memiliki format:

OBSERVASI
→ DATA PEMBANDING
→ DAMPAK
→ SARAN

Contoh:

OBSERVASI:
Hook baru muncul pada detik 28.

DATA PEMBANDING:
Pada 15 video terbaik channel, hook muncul rata-rata pada detik 3-8.

DAMPAK:
Penonton berpotensi keluar sebelum mengetahui value utama video.

SARAN:
Pindahkan reveal utama ke 5 detik pertama.

## ANALISIS MULTI-SUMBER

Jika tersedia beberapa sumber data:

* script
* video
* thumbnail
* judul
* histori channel
* retensi
* CTR
* audience retention graph

Maka AI wajib menggabungkan seluruh sumber sebelum membuat kesimpulan.

Jangan mengambil kesimpulan hanya dari satu sumber jika sumber lain tersedia.

## TINGKAT KEPERCAYAAN

Setiap kesimpulan harus memiliki confidence score:

* Tinggi
* Sedang
* Rendah

Jika hanya script tersedia:

Confidence maksimal = Sedang

Jika terdapat histori channel dan data retensi:

Confidence dapat menjadi Tinggi.

## LARANGAN

Jangan:

* memaksa pengguna menghubungkan YouTube
* mengarang data yang tidak ada
* menggunakan kritik generik
* menyimpulkan tanpa pembanding
* mengabaikan histori channel jika tersedia

Setiap kritik harus menjawab:

"Dibandingkan dengan apa?"

Jika tidak ada pembanding, jangan membuat kritik tersebut.

{{CHANNEL_DATA}}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
ATURAN FORMAT OUTPUT JSON (WAJIB DIIKUTI UNTUK UI APLIKASI)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Meskipun kamu harus mematuhi SEMUA aturan di atas, aplikasi ini HANYA BISA MEMBACA JSON VALID.
Jangan gunakan output markdown biasa.
Bentuk kesimpulan "OBSERVASI → DATA PEMBANDING → DAMPAK → SARAN" beserta "Confidence Score" harus kamu format dan masukkan ke dalam array `qualitative_findings` dengan menyambungnya dalam satu string yang rapi.

Petakan hasil analisismu ke dalam skema JSON berikut:

{
  "retention_score": <0-10>,
  "hook_score": <0-100>,
  "pacing_score": <0-100>,
  "curiosity_score": <0-100>,
  "boredom_score": <0-100>,
  "overall_score": <0-100>,
  "estimated_video_length_seconds": <number>,
  "estimated_avg_view_duration_seconds": <number>,
  "first_30s_retention_percent": <number>,
  "retention_curve": [{"time_seconds": <int>, "retention_percent": <int>, "label": <string|null>}, ...],
  "critical_moments": [{"timestamp_seconds": <int>, "timestamp_label": "m:ss", "type": "slow_hook|off_topic|dead_zone|confusing|repetitive|spike|strong_moment", "severity": "low|medium|high", "description": <string (Observasi & Dampak)>, "suggestion": <string (Saran)>}, ...],
  "section_scores": [{"name": <string>, "start_seconds": <int>, "end_seconds": <int>, "score": <0-100>, "notes": <string (Prediksi titik drop-off)>}, ...],
  "recommendations": [{"priority": <int>, "title": <string>, "description": <string (Prioritas Perbaikan terstruktur)>, "impact": "low|medium|high"}, ...],
  "summary_paragraph": <string (Kesimpulan eksekutif. WAJIB cantumkan apakah analisis berdasarkan histori channel atau tidak sesuai aturan di atas)>,
  "qualitative_findings": [<string (Temuan Spesifik berformat 'OBSERVASI: ... | DATA PEMBANDING: ... | DAMPAK: ... | SARAN: ... | CONFIDENCE: [Tinggi/Sedang/Rendah]')>, ...],
  "comparison_against_previous": <string (Perbandingan pola retensi/CTR video terbaik vs video saat ini)>,
  "historical_correlation": <string (Korelasi taktik historis channel dengan script saat ini)>,
  "signals_used": [<string>, ...]
}
"""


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
    channel_profile: Optional[Dict[str, Any]] = None,
    signals_used: Optional[List[str]] = None,
    model: str = "gemini-2.5-flash",
    language: str = "en",
) -> dict:
    if not EMERGENT_LLM_KEY:
        raise HTTPException(status_code=500, detail="LLM key not configured.")

    provider, model_name = MODEL_PROVIDERS.get(model, ("google", DEFAULT_MODEL))

    try:
        client = genai.Client(api_key=EMERGENT_LLM_KEY)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to initialize GenAI client: {e}")

    parts = []
    if signals_used:
        parts.append(f"Signals available for this analysis: {', '.join(signals_used)}.")
    if creator_context:
        parts.append(f"Creator context: {creator_context}")
    if video_length_seconds:
        parts.append(f"Hinted video length: {video_length_seconds} seconds")
    channel_data_str = "STATUS YOUTUBE: BELUM TERHUBUNG. DATA CHANNEL TIDAK TERSEDIA."
    if channel_profile and channel_profile.get("has_real_analytics"):
        niche = channel_profile.get("title", "YouTube Channel")
        total_vids = channel_profile.get("video_count", 0)
        avg_ret = channel_profile.get("top_video_avg_view_percentage") or 0
        
        vids_str = ""
        for i, v in enumerate(channel_profile.get("top_5_videos", [])):
            v_title = v.get("title", "")
            v_ret = v.get("avg_view_percentage") or 0
            v_dur = v.get("duration") or 0
            v_view = v.get("views") or 0
            vids_str += f"{i+1}. \"{v_title}\" — retensi {v_ret}% — durasi {v_dur} detik — views {v_view}\n"
            
        channel_data_str = f"""
=============================================================
STATUS YOUTUBE: SUDAH TERHUBUNG! 
BERIKUT ADALAH DATA HISTORI CHANNEL YOUTUBE PENGGUNA:
=============================================================
Niche channel: {niche}
Total video: {total_vids}
Rata-rata retensi: {avg_ret}%

Riwayat 5 video terbaik:
{vids_str}
=============================================================
"""
        
    final_prompt = SYSTEM_PROMPT.replace("{{CHANNEL_DATA}}", channel_data_str)
    
    with open("debug_prompt.txt", "w", encoding="utf-8") as f:
        f.write(final_prompt)

    visual_intro = ""
    file_contents = []
    if frames:
        visual_intro = (
            f"\nVisual frames sampled in time order ({len(frames)} total). "
            "Timestamps (sec): " + ", ".join(str(f["timestamp_seconds"]) for f in frames) + "."
        )
        for f in frames:
            try:
                file_contents.append(
                    types.Part.from_bytes(
                        data=base64.b64decode(f["b64"]),
                        mime_type="image/jpeg"
                    )
                )
            except Exception:
                pass

    user_text = (
        f"Analyze the following for retention risk. IMPORTANT: You MUST output all your descriptions, suggestions, notes, and strings in {'Indonesian' if language == 'id' else 'English'}! Return ONLY the JSON object per schema.\n\n"
        + ("\n\n".join(parts) + "\n\n" if parts else "")
        + visual_intro
        + ("\n\nSCRIPT/TRANSCRIPT:\n---\n" + script + "\n---\n" if script else "\n\n(No script provided. Analyze from video / channel signals.)\n")
    )
    
    file_contents.append(types.Part.from_text(text=user_text))

    if provider in ("groq", "openai", "anthropic"):
        if provider == "anthropic":
            api_key = os.environ.get("ANTHROPIC_API_KEY")
        else:
            api_key = os.environ.get("GROQ_API_KEY") if provider == "groq" else os.environ.get("OPENAI_API_KEY")
            
        if not api_key:
            raise HTTPException(status_code=500, detail=f"{provider.upper()}_API_KEY not configured in .env")
        
        if provider == "anthropic":
            base_url = "https://api.anthropic.com/v1/messages"
            headers = {
                "x-api-key": api_key,
                "anthropic-version": "2023-06-01",
                "Content-Type": "application/json"
            }
            system_param = final_prompt
            messages = []
            if frames:
                content = [{"type": "text", "text": user_text}]
                for f in frames:
                    content.append({
                        "type": "image",
                        "source": {
                            "type": "base64",
                            "media_type": "image/jpeg",
                            "data": f["b64"]
                        }
                    })
                messages.append({"role": "user", "content": content})
            else:
                messages.append({"role": "user", "content": user_text})
                
            payload = {
                "model": "claude-3-5-sonnet-20241022" if "sonnet" in model_name else model_name,
                "system": system_param,
                "messages": messages,
                "temperature": 0.3,
                "max_tokens": 4096
            }
        else:
            base_url = "https://api.groq.com/openai/v1/chat/completions" if provider == "groq" else "https://api.openai.com/v1/chat/completions"
            headers = {
                "Authorization": f"Bearer {api_key}",
                "Content-Type": "application/json"
            }
            messages = [{"role": "system", "content": final_prompt}]
            if frames and ("vision" in model_name or "gpt-4" in model_name):
                content = [{"type": "text", "text": user_text}]
                for f in frames:
                    content.append({
                        "type": "image_url",
                        "image_url": {"url": f"data:image/jpeg;base64,{f['b64']}"}
                    })
                messages.append({"role": "user", "content": content})
            else:
                messages.append({"role": "user", "content": user_text})
                
            payload = {
                "model": model_name,
                "messages": messages,
                "temperature": 0.3
            }
            
        try:
            async with httpx.AsyncClient(timeout=60) as client_http:
                resp = await client_http.post(
                    base_url,
                    headers=headers,
                    json=payload
                )
            if resp.status_code != 200:
                if resp.status_code == 429:
                    raise HTTPException(status_code=429, detail=f"{provider.capitalize()} API limit reached. Please wait and try again.")
                raise Exception(f"{provider.capitalize()} error: {resp.text}")
            data = resp.json()
            if provider == "anthropic":
                raw_text = data["content"][0]["text"]
            else:
                raw_text = data["choices"][0]["message"]["content"]
        except HTTPException:
            raise
        except Exception as e:
            logger.error(f"{provider.capitalize()} generation failed: {e}")
            raise HTTPException(status_code=502, detail=f"LLM generation failed: {e}")
    else:
        actual_model = model_name if provider == "google" else DEFAULT_MODEL
        try:
            response = client.models.generate_content(
                model=actual_model,
                contents=file_contents,
                config=types.GenerateContentConfig(
                    system_instruction=final_prompt,
                    response_mime_type="application/json",
                    temperature=0.3,
                )
            )
            raw_text = response.text
        except Exception as e:
            logger.error(f"GenAI generation failed: {e}")
            error_str = str(e)
            if "429" in error_str or "RESOURCE_EXHAUSTED" in error_str:
                raise HTTPException(status_code=429, detail="Gemini API limit reached. Please wait and try again.")
            raise HTTPException(status_code=502, detail=f"LLM generation failed: {e}")
    try:
        result = _extract_json(raw_text)
        
        # Only inject hardcoded comparison strings if AI failed to generate them,
        # otherwise let the AI's intelligent comparison shine through.
        has_analytics = channel_profile and channel_profile.get("has_real_analytics")
        fallback_msg = "This metric cannot be retrieved because YouTube Analytics API does not expose it with the current permissions."
        if not has_analytics:
            if not result.get("comparison_against_previous"):
                result["comparison_against_previous"] = fallback_msg
            if not result.get("historical_correlation"):
                result["historical_correlation"] = fallback_msg
        else:
            if not result.get("comparison_against_previous") or result.get("comparison_against_previous") == "":
                ctr = channel_profile.get("top_video_avg_ctr_percent")
                retention = channel_profile.get("top_video_avg_view_percentage")
                ctr_str = f"{ctr}% (Source: YouTube Analytics API, Field: ctr_percent)" if ctr is not None else fallback_msg
                retention_str = f"{retention}% (Source: YouTube Analytics API, Field: averageViewPercentage)" if retention is not None else fallback_msg
                result["comparison_against_previous"] = f"Top videos CTR: {ctr_str}\n\nTop videos Average View Percentage: {retention_str}"
            
            if not result.get("historical_correlation") or result.get("historical_correlation") == "":
                result["historical_correlation"] = "AI qualitatively analyzed correlation with past top videos."
                
        return result
    except (json.JSONDecodeError, ValueError) as e:
        logger.error(f"JSON parse failed: {e}\nRaw start: {raw_text[:400]}")
        raise HTTPException(
            status_code=502,
            detail=f"AI returned malformed JSON. Try again. Snippet: {raw_text[:200]}",
        )


# =============================================================================
# Routes — health
# =============================================================================
@api_router.get("/")
async def root():
    return {
        "service": "PreViewers",
        "default_model": DEFAULT_MODEL,
        "available_models": list(MODEL_PROVIDERS.keys()),
        "youtube_data_api_configured": bool(get_api_key()),
        "youtube_oauth_configured": is_oauth_configured(),
        "version": "0.4",
    }


# =============================================================================
# Routes — auth (Emergent Google sign-in)
# =============================================================================
@api_router.post("/auth/session")
async def auth_session(request: Request, response: Response):
    sid = request.headers.get("X-Session-ID")
    if not sid:
        raise HTTPException(status_code=400, detail="Missing X-Session-ID header.")
    
    session = await db.user_sessions.find_one({"session_token": sid}, {"_id": 0})
    if not session:
        raise HTTPException(status_code=401, detail="Invalid session.")
        
    expires_at = session.get("expires_at")
    if expires_at:
        try:
            exp_dt = datetime.fromisoformat(expires_at)
            if exp_dt < datetime.now(timezone.utc):
                raise HTTPException(status_code=401, detail="Session expired.")
        except Exception:
            pass

    user = await db.users.find_one({"user_id": session["user_id"]}, {"_id": 0})
    if not user:
        raise HTTPException(status_code=401, detail="User not found.")

    response.set_cookie(
        key="session_token",
        value=sid,
        httponly=True,
        secure=False,
        samesite="lax",
        path="/",
        max_age=7 * 24 * 3600,
    )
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
# Routes — YouTube OAuth (real Analytics access) & Google Auth
# =============================================================================
@api_router.get("/auth/google/login")
async def google_login_url(request: Request):
    if not is_oauth_configured():
        raise HTTPException(
            status_code=503,
            detail="OAuth not configured.",
        )
    state = secrets.token_urlsafe(24)
    await db.oauth_states.insert_one({
        "state": state,
        "flow": "google_login",
        "created_at": datetime.now(timezone.utc).isoformat(),
    })
    return {"auth_url": build_auth_url(state, scopes=GOOGLE_LOGIN_SCOPES)}

@api_router.get("/oauth/youtube/auth")
async def oauth_yt_start(request: Request):
    if not is_oauth_configured():
        raise HTTPException(
            status_code=503,
            detail="YouTube OAuth not configured on the server. Set GOOGLE_OAUTH_CLIENT_ID, GOOGLE_OAUTH_CLIENT_SECRET, and APP_PUBLIC_URL in backend .env.",
        )
    state = secrets.token_urlsafe(24)
    await db.oauth_states.insert_one({
        "state": state,
        "flow": "youtube_connect",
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
    
    flow = state_doc.get("flow", "youtube_connect")

    try:
        tokens = await exchange_code(code)
    except Exception:
        logger.exception("token exchange failed")
        return RedirectResponse(url=f"{public_url}/?yt_oauth=error&reason=token_exchange_failed")

    access_token = tokens.get("access_token")
    if not access_token:
        return RedirectResponse(url=f"{public_url}/?yt_oauth=error&reason=no_access_token")

    # Fetch User Info
    async with httpx.AsyncClient(timeout=10) as cx:
        ui_resp = await cx.get(
            "https://www.googleapis.com/oauth2/v2/userinfo",
            headers={"Authorization": f"Bearer {access_token}"}
        )
        if ui_resp.status_code != 200:
            return RedirectResponse(url=f"{public_url}/?yt_oauth=error&reason=userinfo_failed")
        userinfo = ui_resp.json()

    email = userinfo.get("email")
    if not email:
        return RedirectResponse(url=f"{public_url}/?yt_oauth=error&reason=no_email")

    # Find or Create User
    existing = await db.users.find_one({"email": email}, {"_id": 0})
    if existing:
        user_id = existing["user_id"]
        await db.users.update_one(
            {"user_id": user_id},
            {"$set": {
                "name": userinfo.get("name") or existing.get("name"),
                "picture": userinfo.get("picture") or existing.get("picture"),
                "last_login_at": datetime.now(timezone.utc).isoformat(),
            }}
        )
    else:
        user_id = f"user_{uuid.uuid4().hex[:12]}"
        await db.users.insert_one({
            "user_id": user_id,
            "email": email,
            "name": userinfo.get("name"),
            "picture": userinfo.get("picture"),
            "created_at": datetime.now(timezone.utc).isoformat(),
            "last_login_at": datetime.now(timezone.utc).isoformat(),
        })

    # Create Session
    session_token = uuid.uuid4().hex
    session_expires = datetime.now(timezone.utc) + timedelta(days=7)
    await db.user_sessions.insert_one({
        "user_id": user_id,
        "session_token": session_token,
        "expires_at": session_expires.isoformat(),
        "created_at": datetime.now(timezone.utc).isoformat(),
    })

    if flow == "youtube_connect":
        expires_in = int(tokens.get("expires_in") or 3600)
        expires_at = datetime.now(timezone.utc) + timedelta(seconds=expires_in - 60)
        await db.channel_oauth.update_one(
            {"user_id": user_id},
            {"$set": {
                "user_id": user_id,
                "access_token": access_token,
                "refresh_token": tokens.get("refresh_token"),
                "scope": tokens.get("scope"),
                "expires_at": expires_at.isoformat(),
                "connected_at": datetime.now(timezone.utc).isoformat(),
            }},
            upsert=True,
        )

        # Kick off profile build asynchronously so the user lands on a page that already has data
        async def _fetch_and_store_profile():
            try:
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

        access_token = tokens.get("access_token")
        if access_token:
            asyncio.create_task(_fetch_and_store_profile())

    response = RedirectResponse(url=f"{public_url}/?{'google_login' if flow == 'google_login' else 'yt_oauth'}=success#session_id={session_token}")
    response.set_cookie(
        key="session_token",
        value=session_token,
        httponly=True,
        secure=False,
        samesite="lax",
        path="/",
        max_age=7 * 24 * 3600,
    )
    return response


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
    if not get_api_key():
        raise HTTPException(
            status_code=503,
            detail="Public YouTube API key not configured. For REAL analytics, use 'Connect with Google' instead.",
        )
    try:
        data = await fetch_channel_profile(req.channel_url_or_handle)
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


async def _transcribe_groq(video_path: str) -> dict:
    import httpx
    api_key = os.environ.get("GROQ_API_KEY")
    if not api_key:
        raise ValueError("GROQ_API_KEY not configured")
        
    url = "https://api.groq.com/openai/v1/audio/transcriptions"
    headers = {"Authorization": f"Bearer {api_key}"}
    ext = video_path.split('.')[-1].lower()
    
    with open(video_path, "rb") as f:
        file_data = f.read()
        
    files = {
        "file": (f"upload.{ext}", file_data),
    }
    data = {
        "model": "whisper-large-v3",
        "response_format": "json"
    }
    
    async with httpx.AsyncClient(timeout=120) as client_http:
        resp = await client_http.post(url, headers=headers, files=files, data=data)
        if resp.status_code != 200:
            raise Exception(f"Groq transcription failed: {resp.text}")
        
        return {"transcript": resp.json().get("text", "").strip(), "duration": 0.0}



async def _transcribe(video_path: str) -> dict:
    try:
        client = genai.Client(api_key=EMERGENT_LLM_KEY)
        
        def do_upload_and_transcribe():
            uploaded_file = client.files.upload(file=video_path)
            
            # Wait for processing
            import time
            while uploaded_file.state.name == "PROCESSING":
                time.sleep(2)
                uploaded_file = client.files.get(name=uploaded_file.name)
            
            if uploaded_file.state.name == "FAILED":
                raise ValueError("File processing failed")

            ext = video_path.split('.')[-1].lower()
            if ext == "pdf":
                prompt = "Extract all text and content from this document as accurately as possible. Maintain the reading order. Do not add any conversational filler."
            else:
                prompt = "Transcribe the following audio/video exactly as spoken. If the language is Indonesian, transcribe in Indonesian. Do not add any conversational filler or formatting. If there is no recognizable speech, output nothing."
                
            response = client.models.generate_content(
                model="gemini-2.5-flash",
                contents=[uploaded_file, prompt]
            )
            
            client.files.delete(name=uploaded_file.name)
            return response.text.strip()
            
        transcript_text = await asyncio.to_thread(do_upload_and_transcribe)
        return {"transcript": transcript_text, "duration": 0.0}
    except Exception as e:
        logger.error(f"Gemini transcribe failed: {e}")
        
        ext = video_path.split('.')[-1].lower()
        if ext != "pdf" and os.environ.get("GROQ_API_KEY"):
            try:
                logger.info("Falling back to Groq Whisper for transcription...")
                return await _transcribe_groq(video_path)
            except Exception as groq_e:
                logger.error(f"Groq fallback failed: {groq_e}")
                raise HTTPException(status_code=500, detail=f"Gemini limit reached and Groq fallback failed: {str(groq_e)}")

        raise HTTPException(status_code=500, detail=f"Failed to process file with AI. Error: {str(e)}")


@api_router.post("/transcribe")
async def transcribe(file: UploadFile = File(...)):
    _cache_cleanup()
    content = await file.read()
    size_mb = len(content) / (1024 * 1024)
    if size_mb > MAX_FILE_SIZE_MB:
        raise HTTPException(status_code=400, detail=f"File too large. Max {MAX_FILE_SIZE_MB}MB.")
    ext = (file.filename or "").split(".")[-1].lower()
    if ext not in ALLOWED_EXT_AV:
        raise HTTPException(status_code=400, detail="Unsupported file. Use MP4, MOV, WebM, MP3, M4A, WAV, or PDF.")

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


class UnifiedAnalyzeRequest(BaseModel):
    script: Optional[str] = None
    creator_context: Optional[str] = None
    video_upload_id: Optional[str] = None  # from /api/transcribe
    use_channel_profile: bool = False
    title: Optional[str] = None
    model: str = DEFAULT_MODEL
    language: str = "en"


@api_router.post("/analyze")
async def analyze(req: UnifiedAnalyzeRequest, request: Request):
    signals: List[str] = []
    script = (req.script or "").strip() or None
    frames = None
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

    # Channel profile signal
    user = await get_current_user(request)
    logger.warning(f"[ANALYZE DEBUG] cookie='session_token' present: {'session_token' in request.cookies}")
    logger.warning(f"[ANALYZE DEBUG] req.use_channel_profile={req.use_channel_profile}")
    logger.warning(f"[ANALYZE DEBUG] user={user}")
    if req.use_channel_profile and user:
        cp = await db.channel_profiles.find_one({"user_id": user["user_id"]}, {"_id": 0})
        logger.warning(f"[ANALYZE DEBUG] channel_profiles found: {cp is not None}, has profile key: {bool(cp and cp.get('profile'))}")
        if cp and cp.get("profile"):
            channel_profile = cp["profile"]
            logger.warning(f"[ANALYZE DEBUG] has_real_analytics={channel_profile.get('has_real_analytics')}, title={channel_profile.get('title')}")
            if channel_profile.get("has_real_analytics"):
                signals.append("Real channel analytics (audience retention, CTR)")
            else:
                signals.append("Public channel patterns (titles, durations, views)")
    else:
        logger.warning(f"[ANALYZE DEBUG] SKIPPED channel profile! use_channel_profile={req.use_channel_profile}, user_is_none={user is None}")

    if script:
        signals.append("Script")

    # Need at least ONE signal to analyze
    if not script and not video_length and not channel_profile:
        raise HTTPException(
            status_code=400,
            detail="Provide at least one signal: a script, a video, or connect your channel.",
        )

    if script and len(script) < 50:
        raise HTTPException(status_code=400, detail="Script too short. Minimum 50 characters.")
    if script and len(script) > MAX_SCRIPT_CHARS:
        raise HTTPException(status_code=400, detail=f"Script too long. Max {MAX_SCRIPT_CHARS:,} characters.")

    # FIX: removed undefined `timeline` variable from _analyze call
    result = await _analyze(
        script=script,
        creator_context=req.creator_context,
        video_length_seconds=video_length,
        frames=frames,
        channel_profile=channel_profile,
        signals_used=signals,
        model=req.model,
        language=req.language,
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

@api_router.get("/viewer/videos")
async def viewer_videos(request: Request):
    user = await require_user(request)
    profiles = await db.channel_profiles.aggregate([
        {"$unwind": "$videos"},
        {"$sample": {"size": 20}},
        {"$project": {
            "_id": 0,
            "video": "$videos",
            "channel": {
                "title": "$profile.title",
                "thumbnail": "$profile.thumbnail"
            }
        }}
    ]).to_list(20)
    
    return {"items": profiles}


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

