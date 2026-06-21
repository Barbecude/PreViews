"""YouTube Data API v3 client (no OAuth needed, just an API key).

Pulls public channel + video metadata. For private analytics (audience retention curve,
CTR, average view duration) you'd need OAuth with the YouTube Analytics scope; here we
estimate them from public signals (views, likes, comments, duration).
"""
from __future__ import annotations

import os
import re
import asyncio
import httpx
from typing import Optional, List, Dict, Any
import isodate as _isodate  # noqa: F401 - optional


YT_API_BASE = "https://www.googleapis.com/youtube/v3"


def get_api_key() -> Optional[str]:
    return os.environ.get("YOUTUBE_API_KEY") or None


async def _get(path: str, params: dict, api_key: str) -> dict:
    params = {**params, "key": api_key}
    async with httpx.AsyncClient(timeout=20) as cx:
        r = await cx.get(f"{YT_API_BASE}{path}", params=params)
        if r.status_code == 403:
            raise RuntimeError("YouTube API quota exceeded or key invalid.")
        r.raise_for_status()
        return r.json()


def _parse_iso8601_duration(d: str) -> int:
    """Convert ISO 8601 (PT#M#S) to seconds. Lightweight, no deps."""
    if not d or not d.startswith("PT"):
        return 0
    s = d[2:]
    total = 0
    num = ""
    for ch in s:
        if ch.isdigit():
            num += ch
        elif ch == "H":
            total += int(num or "0") * 3600
            num = ""
        elif ch == "M":
            total += int(num or "0") * 60
            num = ""
        elif ch == "S":
            total += int(num or "0")
            num = ""
    return total


async def resolve_channel(input_str: str, api_key: str) -> dict:
    """Resolve channel from a URL, @handle, channel ID, or username."""
    s = (input_str or "").strip()
    if not s:
        raise ValueError("Empty channel input.")

    # URL forms
    m = re.match(r"https?://(www\.)?youtube\.com/(@[\w\-\.]+|channel/([\w\-]+)|c/([\w\-]+)|user/([\w\-]+))", s)
    if m:
        token = m.group(2)
        if token.startswith("@"):
            s = token
        elif token.startswith("channel/"):
            s = token.split("/", 1)[1]
        elif token.startswith("c/"):
            s = token.split("/", 1)[1]
        elif token.startswith("user/"):
            s = token.split("/", 1)[1]

    # Direct channel ID (UC...)
    if s.startswith("UC") and len(s) >= 20:
        data = await _get("/channels", {"part": "snippet,statistics,contentDetails", "id": s}, api_key)
        if data.get("items"):
            return data["items"][0]

    # @handle
    if s.startswith("@"):
        data = await _get("/channels", {"part": "snippet,statistics,contentDetails", "forHandle": s}, api_key)
        if data.get("items"):
            return data["items"][0]

    # legacy username
    data = await _get("/channels", {"part": "snippet,statistics,contentDetails", "forUsername": s}, api_key)
    if data.get("items"):
        return data["items"][0]

    # fallback: search
    sdata = await _get("/search", {"part": "snippet", "q": s, "type": "channel", "maxResults": 1}, api_key)
    if sdata.get("items"):
        cid = sdata["items"][0]["snippet"].get("channelId") or sdata["items"][0]["id"].get("channelId")
        if cid:
            data = await _get("/channels", {"part": "snippet,statistics,contentDetails", "id": cid}, api_key)
            if data.get("items"):
                return data["items"][0]

    raise ValueError(f"Could not resolve channel from '{input_str}'.")


async def list_recent_videos(channel: dict, api_key: str, max_videos: int = 25) -> List[Dict[str, Any]]:
    uploads = channel.get("contentDetails", {}).get("relatedPlaylists", {}).get("uploads")
    if not uploads:
        return []

    # First, get video IDs from the uploads playlist
    pl = await _get(
        "/playlistItems",
        {"part": "contentDetails,snippet", "playlistId": uploads, "maxResults": min(max_videos, 50)},
        api_key,
    )
    items = pl.get("items", [])
    vids = [it["contentDetails"]["videoId"] for it in items if it.get("contentDetails", {}).get("videoId")]
    if not vids:
        return []

    # Then batch fetch video details
    vdata = await _get(
        "/videos",
        {"part": "snippet,contentDetails,statistics", "id": ",".join(vids[:50])},
        api_key,
    )
    out = []
    for v in vdata.get("items", []):
        sn = v.get("snippet", {})
        st = v.get("statistics", {})
        cd = v.get("contentDetails", {})
        out.append({
            "video_id": v.get("id"),
            "title": sn.get("title"),
            "description": (sn.get("description") or "")[:500],
            "published_at": sn.get("publishedAt"),
            "duration_seconds": _parse_iso8601_duration(cd.get("duration", "")),
            "view_count": int(st.get("viewCount", 0) or 0),
            "like_count": int(st.get("likeCount", 0) or 0),
            "comment_count": int(st.get("commentCount", 0) or 0),
            "thumbnail": (sn.get("thumbnails", {}).get("medium") or sn.get("thumbnails", {}).get("default") or {}).get("url"),
        })
    return out


def derive_channel_profile(channel: dict, videos: List[Dict[str, Any]]) -> Dict[str, Any]:
    """Derive learning signals from public video stats."""
    if not videos:
        return {}

    by_views = sorted(videos, key=lambda v: v["view_count"], reverse=True)
    top = by_views[: max(3, len(by_views) // 5)]
    bottom = by_views[-max(3, len(by_views) // 5):]

    def _avg(arr, key):
        return round(sum(v[key] for v in arr) / len(arr), 2) if arr else 0

    def _engagement(v):
        if v["view_count"] <= 0:
            return 0
        return (v["like_count"] + v["comment_count"] * 3) / v["view_count"]

    avg_views_all = _avg(videos, "view_count")
    avg_duration_all = _avg(videos, "duration_seconds")
    avg_likes_top = _avg(top, "like_count")
    avg_duration_top = _avg(top, "duration_seconds")
    avg_duration_bottom = _avg(bottom, "duration_seconds")

    # Title patterns: rough token frequency on top vs bottom
    def title_tokens(arr):
        toks = {}
        for v in arr:
            for w in re.findall(r"[A-Za-z][A-Za-z']{2,}", (v["title"] or "").lower()):
                toks[w] = toks.get(w, 0) + 1
        return toks

    top_tokens = title_tokens(top)
    bottom_tokens = title_tokens(bottom)
    # Tokens strongly biased to top
    title_keywords = sorted(
        [(w, c) for w, c in top_tokens.items() if c >= 2 and bottom_tokens.get(w, 0) < c],
        key=lambda x: -x[1],
    )[:10]

    return {
        "channel_id": channel.get("id"),
        "title": channel.get("snippet", {}).get("title"),
        "description": (channel.get("snippet", {}).get("description") or "")[:500],
        "thumbnail": (channel.get("snippet", {}).get("thumbnails", {}).get("medium") or {}).get("url"),
        "subscriber_count": int(channel.get("statistics", {}).get("subscriberCount", 0) or 0),
        "video_count": int(channel.get("statistics", {}).get("videoCount", 0) or 0),
        "total_views": int(channel.get("statistics", {}).get("viewCount", 0) or 0),
        "sample_size": len(videos),
        "avg_views_per_video": avg_views_all,
        "avg_duration_seconds": avg_duration_all,
        "top_video_avg_duration_seconds": avg_duration_top,
        "bottom_video_avg_duration_seconds": avg_duration_bottom,
        "avg_engagement_rate": round(sum(_engagement(v) for v in videos) / len(videos), 4),
        "top_video_avg_likes": avg_likes_top,
        "top_title_keywords": [w for w, _ in title_keywords],
        "top_3_videos": [
            {"title": v["title"], "views": v["view_count"], "duration": v["duration_seconds"], "thumbnail": v["thumbnail"]}
            for v in by_views[:3]
        ],
    }


async def fetch_channel_profile(handle_or_url: str) -> Dict[str, Any]:
    api_key = get_api_key()
    if not api_key:
        raise RuntimeError("YOUTUBE_API_KEY not configured on the server.")
    channel = await resolve_channel(handle_or_url, api_key)
    videos = await list_recent_videos(channel, api_key, max_videos=25)
    profile = derive_channel_profile(channel, videos)
    return {"profile": profile, "videos": videos}
