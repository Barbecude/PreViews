"""YouTube OAuth + Data API + Analytics API integration.

OAuth scopes used:
- https://www.googleapis.com/auth/youtube.readonly       (channels, videos, playlists)
- https://www.googleapis.com/auth/yt-analytics.readonly  (audience retention, CTR, watch time)

The signed-in user must be the channel owner; YouTube Analytics API only returns data
for the authenticated user's own channel.
"""
from __future__ import annotations

import os
import re
import uuid
import secrets
import logging
from typing import Optional, List, Dict, Any
from datetime import datetime, timezone
from urllib.parse import urlencode

import httpx

from youtube_client import _parse_iso8601_duration

logger = logging.getLogger("previewer.youtube_oauth")

GOOGLE_OAUTH_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth"
GOOGLE_OAUTH_TOKEN_URL = "https://oauth2.googleapis.com/token"
GOOGLE_OAUTH_REVOKE_URL = "https://oauth2.googleapis.com/revoke"

YT_DATA_BASE = "https://www.googleapis.com/youtube/v3"
YT_ANALYTICS_BASE = "https://youtubeanalytics.googleapis.com/v2"

SCOPES = [
    "https://www.googleapis.com/auth/youtube.readonly",
    "https://www.googleapis.com/auth/yt-analytics.readonly",
]


def get_client_id() -> Optional[str]:
    return os.environ.get("GOOGLE_OAUTH_CLIENT_ID") or None


def get_client_secret() -> Optional[str]:
    return os.environ.get("GOOGLE_OAUTH_CLIENT_SECRET") or None


def get_redirect_uri() -> str:
    base = os.environ.get("APP_PUBLIC_URL", "")
    base = base.rstrip("/")
    return f"{base}/api/oauth/youtube/callback"


def is_oauth_configured() -> bool:
    return bool(get_client_id() and get_client_secret() and os.environ.get("APP_PUBLIC_URL"))


def build_auth_url(state: str) -> str:
    params = {
        "client_id": get_client_id(),
        "redirect_uri": get_redirect_uri(),
        "response_type": "code",
        "scope": " ".join(SCOPES),
        "access_type": "offline",
        "prompt": "consent",
        "include_granted_scopes": "true",
        "state": state,
    }
    return f"{GOOGLE_OAUTH_AUTH_URL}?{urlencode(params)}"


async def exchange_code(code: str) -> Dict[str, Any]:
    async with httpx.AsyncClient(timeout=20) as cx:
        r = await cx.post(
            GOOGLE_OAUTH_TOKEN_URL,
            data={
                "code": code,
                "client_id": get_client_id(),
                "client_secret": get_client_secret(),
                "redirect_uri": get_redirect_uri(),
                "grant_type": "authorization_code",
            },
        )
        if r.status_code != 200:
            raise RuntimeError(f"Token exchange failed: {r.status_code} {r.text[:200]}")
        return r.json()


async def refresh_token(refresh_token_value: str) -> Dict[str, Any]:
    async with httpx.AsyncClient(timeout=20) as cx:
        r = await cx.post(
            GOOGLE_OAUTH_TOKEN_URL,
            data={
                "refresh_token": refresh_token_value,
                "client_id": get_client_id(),
                "client_secret": get_client_secret(),
                "grant_type": "refresh_token",
            },
        )
        if r.status_code != 200:
            raise RuntimeError(f"Token refresh failed: {r.status_code} {r.text[:200]}")
        return r.json()


async def revoke_token(token: str) -> None:
    try:
        async with httpx.AsyncClient(timeout=10) as cx:
            await cx.post(GOOGLE_OAUTH_REVOKE_URL, data={"token": token})
    except Exception as e:
        logger.warning(f"Revoke failed: {e}")


# -----------------------------
# Authed API calls
# -----------------------------
async def _yt_get(url: str, params: dict, access_token: str) -> dict:
    async with httpx.AsyncClient(timeout=30) as cx:
        r = await cx.get(
            url,
            params=params,
            headers={"Authorization": f"Bearer {access_token}", "Accept": "application/json"},
        )
        if r.status_code == 401:
            raise PermissionError("Access token expired or invalid.")
        if r.status_code >= 400:
            raise RuntimeError(f"YouTube API error {r.status_code}: {r.text[:300]}")
        return r.json()


async def fetch_my_channel(access_token: str) -> dict:
    data = await _yt_get(
        f"{YT_DATA_BASE}/channels",
        {"part": "snippet,statistics,contentDetails,brandingSettings", "mine": "true"},
        access_token,
    )
    items = data.get("items", [])
    if not items:
        raise RuntimeError("No channel found for this Google account.")
    return items[0]


async def fetch_recent_videos(channel: dict, access_token: str, max_videos: int = 30) -> List[Dict[str, Any]]:
    uploads = channel.get("contentDetails", {}).get("relatedPlaylists", {}).get("uploads")
    if not uploads:
        return []

    pl = await _yt_get(
        f"{YT_DATA_BASE}/playlistItems",
        {"part": "contentDetails,snippet", "playlistId": uploads, "maxResults": min(max_videos, 50)},
        access_token,
    )
    items = pl.get("items", [])
    vids = [it["contentDetails"]["videoId"] for it in items if it.get("contentDetails", {}).get("videoId")]
    if not vids:
        return []

    vdata = await _yt_get(
        f"{YT_DATA_BASE}/videos",
        {"part": "snippet,contentDetails,statistics", "id": ",".join(vids[:50])},
        access_token,
    )
    out = []
    for v in vdata.get("items", []):
        sn = v.get("snippet", {})
        st = v.get("statistics", {})
        cd = v.get("contentDetails", {})
        thumb = sn.get("thumbnails", {})
        out.append({
            "video_id": v.get("id"),
            "title": sn.get("title"),
            "description": (sn.get("description") or "")[:400],
            "published_at": sn.get("publishedAt"),
            "duration_seconds": _parse_iso8601_duration(cd.get("duration", "")),
            "view_count": int(st.get("viewCount", 0) or 0),
            "like_count": int(st.get("likeCount", 0) or 0),
            "comment_count": int(st.get("commentCount", 0) or 0),
            "thumbnail": (thumb.get("medium") or thumb.get("default") or {}).get("url"),
        })
    return out


# -----------------------------
# YouTube Analytics API (real retention, CTR, watch time)
# -----------------------------
async def fetch_video_retention(video_id: str, access_token: str, channel_id: str) -> Optional[List[Dict[str, Any]]]:
    """audienceWatchRatio per elapsedVideoTimeRatio (0.0 → 1.0 in 0.01 steps)."""
    try:
        data = await _yt_get(
            f"{YT_ANALYTICS_BASE}/reports",
            {
                "ids": f"channel=={channel_id}",
                "startDate": "2010-01-01",
                "endDate": datetime.now(timezone.utc).date().isoformat(),
                "metrics": "audienceWatchRatio",
                "dimensions": "elapsedVideoTimeRatio",
                "filters": f"video=={video_id}",
                "sort": "elapsedVideoTimeRatio",
                "maxResults": 200,
            },
            access_token,
        )
        rows = data.get("rows", [])
        return [{"ratio": float(r[0]), "watch_ratio": float(r[1])} for r in rows] if rows else None
    except Exception as e:
        logger.warning(f"retention fetch failed for {video_id}: {e}")
        return None


async def fetch_channel_summary(channel_id: str, access_token: str, days: int = 365) -> Optional[Dict[str, Any]]:
    """Summary metrics for the channel over the last N days."""
    try:
        start = (datetime.now(timezone.utc) - __import__("datetime").timedelta(days=days)).date().isoformat()
        end = datetime.now(timezone.utc).date().isoformat()
        data = await _yt_get(
            f"{YT_ANALYTICS_BASE}/reports",
            {
                "ids": f"channel=={channel_id}",
                "startDate": start,
                "endDate": end,
                "metrics": "views,estimatedMinutesWatched,averageViewDuration,averageViewPercentage,subscribersGained,impressions,cardImpressions,cardClickRate",
            },
            access_token,
        )
        rows = data.get("rows", [])
        cols = [c.get("name") for c in data.get("columnHeaders", [])]
        if not rows:
            return None
        row = rows[0]
        result = {col: row[i] for i, col in enumerate(cols)}
        # Estimate CTR if impressions data available
        impressions = result.get("impressions") or 0
        views = result.get("views") or 0
        if impressions and impressions > 0:
            result["estimated_ctr_percent"] = round((views / impressions) * 100, 2)
        return result
    except Exception as e:
        logger.warning(f"channel summary failed: {e}")
        return None


async def fetch_top_videos_summary(channel_id: str, access_token: str, video_ids: List[str], days: int = 365) -> Dict[str, Dict[str, Any]]:
    """Per-video metrics: views, avgViewDuration, avgViewPercentage, ctr."""
    if not video_ids:
        return {}
    try:
        import datetime as _dt
        start = (datetime.now(timezone.utc) - _dt.timedelta(days=days)).date().isoformat()
        end = datetime.now(timezone.utc).date().isoformat()
        data = await _yt_get(
            f"{YT_ANALYTICS_BASE}/reports",
            {
                "ids": f"channel=={channel_id}",
                "startDate": start,
                "endDate": end,
                "metrics": "views,averageViewDuration,averageViewPercentage,impressions",
                "dimensions": "video",
                "filters": f"video=={','.join(video_ids[:50])}",
                "maxResults": 50,
            },
            access_token,
        )
        rows = data.get("rows", [])
        cols = [c.get("name") for c in data.get("columnHeaders", [])]
        out = {}
        for r in rows:
            rec = {col: r[i] for i, col in enumerate(cols)}
            vid = rec.pop("video", None)
            if vid:
                if rec.get("impressions") and rec["impressions"] > 0:
                    rec["ctr_percent"] = round((rec.get("views", 0) / rec["impressions"]) * 100, 2)
                out[vid] = rec
        return out
    except Exception as e:
        logger.warning(f"top videos summary failed: {e}")
        return {}


# -----------------------------
# Build full profile
# -----------------------------
def derive_personal_profile(channel: dict, videos: List[Dict[str, Any]], analytics_summary: Optional[Dict[str, Any]], per_video_analytics: Dict[str, Dict[str, Any]], top_retentions: List[Dict[str, Any]]) -> Dict[str, Any]:
    if not videos:
        return {}

    # Sort by avgViewPercentage if we have analytics, else by views
    def sort_key(v):
        a = per_video_analytics.get(v["video_id"], {})
        return a.get("averageViewPercentage", 0) or 0

    has_analytics = any(per_video_analytics.values())
    if has_analytics:
        sorted_vids = sorted(videos, key=sort_key, reverse=True)
    else:
        sorted_vids = sorted(videos, key=lambda v: v["view_count"], reverse=True)

    top = sorted_vids[: max(3, len(sorted_vids) // 4)]
    bottom = sorted_vids[-max(3, len(sorted_vids) // 4):]

    def _avg(arr, key):
        return round(sum(v[key] for v in arr) / len(arr), 2) if arr else 0

    def title_tokens(arr):
        toks = {}
        for v in arr:
            for w in re.findall(r"[A-Za-z][A-Za-z']{2,}", (v["title"] or "").lower()):
                toks[w] = toks.get(w, 0) + 1
        return toks

    top_tokens = title_tokens(top)
    bottom_tokens = title_tokens(bottom)
    title_keywords = sorted(
        [(w, c) for w, c in top_tokens.items() if c >= 2 and bottom_tokens.get(w, 0) < c],
        key=lambda x: -x[1],
    )[:12]

    # Aggregate analytics for top vs bottom
    def _agg_analytics(arr, key):
        vals = [per_video_analytics.get(v["video_id"], {}).get(key) for v in arr]
        vals = [x for x in vals if x is not None]
        return round(sum(vals) / len(vals), 2) if vals else None

    avg_view_pct_top = _agg_analytics(top, "averageViewPercentage")
    avg_view_pct_bottom = _agg_analytics(bottom, "averageViewPercentage")
    avg_view_dur_top = _agg_analytics(top, "averageViewDuration")
    ctr_top = _agg_analytics(top, "ctr_percent")
    ctr_bottom = _agg_analytics(bottom, "ctr_percent")

    profile = {
        "channel_id": channel.get("id"),
        "title": channel.get("snippet", {}).get("title"),
        "description": (channel.get("snippet", {}).get("description") or "")[:500],
        "thumbnail": (channel.get("snippet", {}).get("thumbnails", {}).get("medium") or {}).get("url"),
        "subscriber_count": int(channel.get("statistics", {}).get("subscriberCount", 0) or 0),
        "video_count": int(channel.get("statistics", {}).get("videoCount", 0) or 0),
        "total_views": int(channel.get("statistics", {}).get("viewCount", 0) or 0),
        "sample_size": len(videos),
        "has_real_analytics": has_analytics,
        "avg_views_per_video": _avg(videos, "view_count"),
        "avg_duration_seconds": _avg(videos, "duration_seconds"),
        "top_video_avg_duration_seconds": _avg(top, "duration_seconds"),
        "bottom_video_avg_duration_seconds": _avg(bottom, "duration_seconds"),
        "top_video_avg_view_percentage": avg_view_pct_top,
        "bottom_video_avg_view_percentage": avg_view_pct_bottom,
        "top_video_avg_view_duration_seconds": avg_view_dur_top,
        "top_video_avg_ctr_percent": ctr_top,
        "bottom_video_avg_ctr_percent": ctr_bottom,
        "channel_summary_365d": analytics_summary,
        "top_title_keywords": [w for w, _ in title_keywords],
        "top_5_videos": [
            {
                "video_id": v["video_id"],
                "title": v["title"],
                "views": v["view_count"],
                "duration": v["duration_seconds"],
                "thumbnail": v["thumbnail"],
                "avg_view_percentage": per_video_analytics.get(v["video_id"], {}).get("averageViewPercentage"),
                "ctr_percent": per_video_analytics.get(v["video_id"], {}).get("ctr_percent"),
            }
            for v in sorted_vids[:5]
        ],
        "top_video_retentions": top_retentions[:3],  # sampled retention curves from top videos
    }
    return profile


async def build_authed_profile(access_token: str) -> Dict[str, Any]:
    channel = await fetch_my_channel(access_token)
    channel_id = channel["id"]
    videos = await fetch_recent_videos(channel, access_token, max_videos=30)

    # Analytics summary (channel level)
    analytics_summary = await fetch_channel_summary(channel_id, access_token, days=365)

    # Per-video analytics (CTR, avgViewPercentage)
    vid_ids = [v["video_id"] for v in videos]
    per_video_analytics = await fetch_top_videos_summary(channel_id, access_token, vid_ids)

    # Retention curves for top 3 videos by avgViewPercentage
    def _key(v):
        return per_video_analytics.get(v["video_id"], {}).get("averageViewPercentage", 0) or 0
    top3 = sorted(videos, key=_key, reverse=True)[:3]

    top_retentions: List[Dict[str, Any]] = []
    for v in top3:
        rc = await fetch_video_retention(v["video_id"], access_token, channel_id)
        if rc:
            top_retentions.append({
                "video_id": v["video_id"],
                "title": v["title"],
                "duration_seconds": v["duration_seconds"],
                "curve": rc,  # list of {ratio, watch_ratio}
            })

    profile = derive_personal_profile(channel, videos, analytics_summary, per_video_analytics, top_retentions)
    return {"profile": profile, "videos": videos}
