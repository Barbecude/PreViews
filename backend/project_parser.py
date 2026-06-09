"""
Parser for video-editor project files: Premiere Pro XML, FCPX XML, DaVinci Resolve XML, and EDL.

We don't try to be a full timeline reader — we extract enough to derive editing rhythm
signals that AI can reason about:
    - cut_points (seconds)
    - shot_lengths (seconds, per clip)
    - total_duration (seconds)
    - clip_count, avg_shot_length, median_shot_length, std_shot_length
    - cut_density_curve: rolling cuts-per-30s window over the timeline
    - silence_windows (heuristic from audio gaps in XML — best effort)
    - pacing_changes: timestamps where shot-length pattern shifts significantly

Returns a TimelineSummary dict that's safe to feed into the analyzer.
"""
from __future__ import annotations

import re
import io
import os
import statistics
from typing import List, Dict, Any, Optional
from xml.etree import ElementTree as ET


def _fmt_ts(s: float) -> str:
    s = max(0, int(s))
    return f"{s // 60}:{s % 60:02d}"


# -----------------------------
# EDL parser
# -----------------------------
_TC_RE = re.compile(r"(\d{2}):(\d{2}):(\d{2}):(\d{2})")


def _tc_to_seconds(tc: str, fps: float = 24.0) -> float:
    m = _TC_RE.match(tc.strip())
    if not m:
        return 0.0
    h, mi, s, f = (int(x) for x in m.groups())
    return h * 3600 + mi * 60 + s + (f / fps)


def parse_edl(text: str, fps: float = 24.0) -> Dict[str, Any]:
    """
    EDL CMX-3600 lines look like:
      001  AX       V     C        00:00:00:00 00:00:04:11 01:00:00:00 01:00:04:11
    record-in / record-out are the last two timecodes per line. We normalize record times
    so the timeline starts at 0 (subtracting the first record-in).
    """
    clips = []
    cuts = []
    record_offset = None
    for line in text.splitlines():
        m = re.findall(_TC_RE, line)
        if len(m) >= 4 and re.match(r"^\s*\d+\s+", line):
            tcs = [f"{a}:{b}:{c}:{d}" for (a, b, c, d) in m]
            try:
                rec_in = _tc_to_seconds(tcs[-2], fps)
                rec_out = _tc_to_seconds(tcs[-1], fps)
                if record_offset is None:
                    record_offset = rec_in
                rec_in -= record_offset
                rec_out -= record_offset
                if rec_out > rec_in:
                    clips.append({"start": rec_in, "end": rec_out, "duration": rec_out - rec_in})
                    cuts.append(rec_in)
            except Exception:
                continue
    return _summarize(clips, cuts, source="EDL")


# -----------------------------
# Premiere Pro XML (Final Cut Pro 7 XML format)
# -----------------------------
def parse_premiere_xml(text: str) -> Dict[str, Any]:
    """Premiere Pro exports an FCP7-style xmeml. Look for <clipitem> on video tracks."""
    root = ET.fromstring(text)
    # Compute timebase
    rate_el = root.find(".//sequence/rate/timebase")
    fps = float(rate_el.text) if rate_el is not None and rate_el.text else 24.0

    clips = []
    cuts = []
    for video_track in root.findall(".//sequence/media/video/track"):
        for clipitem in video_track.findall("./clipitem"):
            s_el = clipitem.find("start")
            e_el = clipitem.find("end")
            if s_el is None or e_el is None:
                continue
            try:
                start_f = int(s_el.text)
                end_f = int(e_el.text)
                if start_f < 0 or end_f < 0:
                    continue
                start = start_f / fps
                end = end_f / fps
                if end > start:
                    clips.append({"start": start, "end": end, "duration": end - start})
                    cuts.append(start)
            except Exception:
                continue

    return _summarize(clips, cuts, source="Premiere XML", fps=fps)


# -----------------------------
# Final Cut Pro X (FCPXML)
# -----------------------------
def parse_fcpxml(text: str) -> Dict[str, Any]:
    """FCPX XML uses fractional-second strings like '120120/24000s'."""
    root = ET.fromstring(text)
    clips = []
    cuts = []

    def parse_time(s: Optional[str]) -> float:
        if not s:
            return 0.0
        s = s.strip()
        if s.endswith("s"):
            s = s[:-1]
        if "/" in s:
            num, den = s.split("/")
            try:
                return float(num) / float(den)
            except Exception:
                return 0.0
        try:
            return float(s)
        except Exception:
            return 0.0

    # spine holds primary storyline clips
    for spine in root.findall(".//spine"):
        offset_accum = 0.0
        for child in list(spine):
            if child.tag in ("clip", "asset-clip", "gap", "title", "video", "ref-clip", "mc-clip", "sync-clip"):
                duration = parse_time(child.get("duration"))
                offset_attr = child.get("offset")
                if offset_attr:
                    start = parse_time(offset_attr)
                else:
                    start = offset_accum
                end = start + duration
                if child.tag != "gap" and duration > 0:
                    clips.append({"start": start, "end": end, "duration": duration})
                    cuts.append(start)
                offset_accum = end

    return _summarize(clips, cuts, source="Final Cut Pro XML")


# -----------------------------
# DaVinci Resolve XML
# -----------------------------
def parse_davinci_xml(text: str) -> Dict[str, Any]:
    """DaVinci exports a variant of FCP7 XML — fall back to premiere parser, then fcpxml."""
    try:
        return {**parse_premiere_xml(text), "source": "DaVinci Resolve XML"}
    except ET.ParseError:
        return {**parse_fcpxml(text), "source": "DaVinci Resolve XML"}


# -----------------------------
# Auto-detect
# -----------------------------
def parse_project_file(filename: str, content: bytes) -> Dict[str, Any]:
    name_lower = (filename or "").lower()
    text = content.decode("utf-8", errors="ignore")
    ext = name_lower.rsplit(".", 1)[-1] if "." in name_lower else ""

    if ext == "edl":
        return parse_edl(text)

    head = text[:4096]
    # Sniff XML root
    if "<fcpxml" in head:
        return parse_fcpxml(text)
    if "<xmeml" in head:
        # Premiere & DaVinci both use xmeml. DaVinci often advertises in comment / project name.
        if "davinci" in head.lower() or "resolve" in head.lower():
            return {**parse_premiere_xml(text), "source": "DaVinci Resolve XML"}
        return parse_premiere_xml(text)

    # last resort: try EDL
    if re.search(_TC_RE, text):
        return parse_edl(text)

    raise ValueError("Unsupported project file. Use Premiere XML, Final Cut Pro XML (.fcpxml), DaVinci XML, or .edl.")


# -----------------------------
# Summary stats
# -----------------------------
def _summarize(clips: List[Dict[str, float]], cuts: List[float], source: str, fps: float = 24.0) -> Dict[str, Any]:
    clips = sorted(clips, key=lambda c: c["start"])
    cuts = sorted(cuts)
    durations = [c["duration"] for c in clips if c.get("duration", 0) > 0]
    total_duration = (clips[-1]["end"] if clips else 0.0)

    avg = statistics.mean(durations) if durations else 0.0
    med = statistics.median(durations) if durations else 0.0
    std = statistics.pstdev(durations) if len(durations) > 1 else 0.0

    # Cut density: cuts per 30s window
    density = []
    if total_duration > 0:
        window = 30.0
        t = 0.0
        while t < total_duration:
            count = sum(1 for c in cuts if t <= c < t + window)
            density.append({"time_seconds": int(t), "cuts": count})
            t += window

    # Pacing changes: compare avg shot length in first half vs second half of each minute
    pacing_changes = []
    if durations and total_duration > 60:
        # detect timestamps where rolling 30s avg shot length jumps >2x
        rolling = []
        for i in range(0, int(total_duration), 30):
            window_clips = [c for c in clips if i <= c["start"] < i + 30]
            if window_clips:
                rolling.append((i, statistics.mean([c["duration"] for c in window_clips])))
        for i in range(1, len(rolling)):
            t, current_avg = rolling[i]
            _, prev_avg = rolling[i - 1]
            if prev_avg > 0 and current_avg / prev_avg >= 2.0:
                pacing_changes.append({
                    "timestamp_seconds": t,
                    "timestamp_label": _fmt_ts(t),
                    "ratio": round(current_avg / prev_avg, 2),
                    "note": f"Shot length jumps {round(current_avg / prev_avg, 1)}x — pacing slows significantly.",
                })

    # Hook density (cuts in first 30s)
    hook_cuts = sum(1 for c in cuts if c < 30)

    return {
        "source": source,
        "fps": fps,
        "total_duration_seconds": round(total_duration, 2),
        "clip_count": len(clips),
        "cut_count": len(cuts),
        "cut_points": [round(c, 2) for c in cuts[:200]],  # cap
        "shot_lengths_seconds": [round(d, 2) for d in durations[:200]],
        "avg_shot_length_seconds": round(avg, 2),
        "median_shot_length_seconds": round(med, 2),
        "shot_length_stddev": round(std, 2),
        "cut_density_curve": density,
        "pacing_changes": pacing_changes,
        "hook_density_first_30s_cuts": hook_cuts,
    }
