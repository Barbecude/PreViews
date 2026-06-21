"""Backend API tests for PreViewers v2."""
import io
import os
import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL").rstrip("/")

TUTORIAL_SCRIPT = (
    "[HOOK] Welcome back to the channel. Today I'm going to show you the three biggest mistakes "
    "new Python developers make when they start writing async code, and how to fix them in under "
    "ten minutes. Number one is blocking the event loop with sync I/O calls inside an async function. "
    "[B-ROLL of code editor] If you call requests.get inside an async def, the entire loop stalls. "
    "Use httpx.AsyncClient instead. Number two is forgetting to await coroutines, which silently "
    "creates warnings instead of running your code. [DEMO] Watch what happens when I drop the await. "
    "Number three is mixing threads and asyncio without understanding the executor model. "
    "[CTA] If this helped, subscribe and hit the bell, see you next week."
)

EDL_FIXTURE = """TITLE: Sample
FCM: NON-DROP FRAME

001  AX       V     C        00:00:00:00 00:00:04:11 01:00:00:00 01:00:04:11
002  AX       V     C        00:00:04:11 00:00:09:23 01:00:04:11 01:00:09:23
003  AX       V     C        00:00:09:23 00:00:14:00 01:00:09:23 01:00:14:00
004  AX       V     C        00:00:14:00 00:00:35:12 01:00:14:00 01:00:35:12
005  AX       V     C        00:00:35:12 00:01:05:00 01:00:35:12 01:01:05:00
006  AX       V     C        00:01:05:00 00:01:12:00 01:01:05:00 01:01:12:00
007  AX       V     C        00:01:12:00 00:01:55:00 01:01:12:00 01:01:55:00
008  AX       V     C        00:01:55:00 00:02:00:00 01:01:55:00 01:02:00:00
"""


@pytest.fixture(scope="session")
def session():
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    return s


# ---- ROOT ----
class TestRoot:
    def test_root_returns_service_info(self, session):
        r = session.get(f"{BASE_URL}/api/")
        assert r.status_code == 200, r.text
        d = r.json()
        assert d.get("model") == "claude-sonnet-4-5-20250929"
        assert "youtube_configured" in d
        assert isinstance(d["youtube_configured"], bool)


# ---- /analyze validation ----
class TestAnalyzeValidation:
    def test_too_short_returns_400(self, session):
        r = session.post(f"{BASE_URL}/api/analyze", json={"script": "short"})
        assert r.status_code == 400
        assert "too short" in str(r.json().get("detail", "")).lower()

    def test_too_long_returns_400(self, session):
        # New limit is 200,000 chars
        long_script = "a" * 200_001
        r = session.post(f"{BASE_URL}/api/analyze", json={"script": long_script})
        assert r.status_code == 400
        assert "too long" in str(r.json().get("detail", "")).lower()


# ---- /analyze happy path (full new schema) ----
class TestAnalyzeHappyPath:
    @pytest.fixture(scope="class")
    def analyze_response(self, session):
        r = session.post(
            f"{BASE_URL}/api/analyze",
            json={"script": TUTORIAL_SCRIPT, "creator_context": "Tech tutorial channel"},
            timeout=180,
        )
        assert r.status_code == 200, r.text
        return r.json()

    def test_risk_score_and_subscores(self, analyze_response):
        d = analyze_response
        assert 0 <= d["risk_score"] <= 10
        for k in ("hook_score", "pacing_score", "curiosity_score", "boredom_score"):
            assert 0 <= d[k] <= 100, f"{k}={d[k]}"
        assert 0 <= d["overall_score"] <= 100

    def test_estimates_and_curve(self, analyze_response):
        d = analyze_response
        assert d["estimated_video_length_seconds"] > 0
        assert d["estimated_avg_view_duration_seconds"] >= 0
        assert 0 <= d["first_30s_retention_percent"] <= 100
        curve = d["retention_curve"]
        assert isinstance(curve, list) and len(curve) >= 3
        assert curve[0]["time_seconds"] == 0
        assert curve[0]["retention_percent"] == 100

    def test_critical_moments_schema(self, analyze_response):
        allowed_types = {"slow_hook", "off_topic", "dead_zone", "confusing", "repetitive", "spike", "strong_moment"}
        allowed_sev = {"low", "medium", "high"}
        for cm in analyze_response["critical_moments"]:
            assert {"timestamp_seconds", "timestamp_label", "type", "severity", "description", "suggestion"} <= set(cm.keys())
            assert cm["type"] in allowed_types
            assert cm["severity"] in allowed_sev

    def test_section_scores_and_recs(self, analyze_response):
        d = analyze_response
        for s in d["section_scores"]:
            assert {"name", "start_seconds", "end_seconds", "score", "notes"} <= set(s.keys())
        recs = d["recommendations"]
        assert isinstance(recs, list) and len(recs) > 0
        for rec in recs:
            assert {"title", "description", "impact"} <= set(rec.keys())
            assert rec["impact"] in {"low", "medium", "high"}
        prios = [r.get("priority") for r in recs if r.get("priority") is not None]
        if len(prios) >= 2:
            assert prios == sorted(prios)

    def test_summary_and_qualitative(self, analyze_response):
        d = analyze_response
        s = d["summary_paragraph"]
        assert isinstance(s, str) and len(s) >= 50
        low = s.lower()
        assert "directional" in low or "estimate" in low or "estimat" in low
        qf = d["qualitative_findings"]
        assert isinstance(qf, list) and len(qf) >= 3
        assert all(isinstance(x, str) for x in qf)

    def test_chained_requests_no_body_stream_bug(self, session):
        # Two quick chained requests to ensure no shared mutable state breakage.
        r1 = session.post(f"{BASE_URL}/api/analyze", json={"script": "x"})
        assert r1.status_code == 400
        r2 = session.post(f"{BASE_URL}/api/analyze", json={"script": "y"})
        assert r2.status_code == 400


# ---- /transcribe validation ----
class TestTranscribeValidation:
    def test_unsupported_file_type_rejected(self):
        files = {"file": ("notes.txt", io.BytesIO(b"hello world this is a text file"), "text/plain")}
        r = requests.post(f"{BASE_URL}/api/transcribe", files=files, timeout=30)
        assert r.status_code == 400
        assert "unsupported" in str(r.json().get("detail", "")).lower()


# ---- /parse_project ----
class TestParseProject:
    def test_edl_parsing(self):
        files = {"file": ("sample.edl", io.BytesIO(EDL_FIXTURE.encode()), "text/plain")}
        r = requests.post(f"{BASE_URL}/api/parse_project", files=files, timeout=30)
        assert r.status_code == 200, r.text
        d = r.json()
        assert d["source"] == "EDL"
        assert abs(d["total_duration_seconds"] - 120) < 1.0, f"total={d['total_duration_seconds']}"
        assert d["cut_count"] == 8
        assert d["hook_density_first_30s_cuts"] >= 3
        assert d["avg_shot_length_seconds"] > 0

    def test_rejects_txt(self):
        files = {"file": ("notes.txt", io.BytesIO(b"not a project file"), "text/plain")}
        r = requests.post(f"{BASE_URL}/api/parse_project", files=files, timeout=30)
        assert r.status_code == 400
        assert "unsupported" in str(r.json().get("detail", "")).lower()


# ---- /analyze_project ----
class TestAnalyzeProject:
    def test_analyze_project_with_timeline(self, session):
        # Build a minimal timeline payload (mirrors parser output)
        timeline = {
            "source": "EDL",
            "total_duration_seconds": 120.0,
            "clip_count": 8,
            "cut_count": 8,
            "avg_shot_length_seconds": 15.0,
            "median_shot_length_seconds": 10.0,
            "shot_length_stddev": 12.0,
            "hook_density_first_30s_cuts": 3,
            "pacing_changes": [],
        }
        r = session.post(
            f"{BASE_URL}/api/analyze_project",
            json={"timeline": timeline, "creator_context": "fast-cut tutorial"},
            timeout=180,
        )
        assert r.status_code == 200, r.text
        d = r.json()
        assert "risk_score" in d
        assert "retention_curve" in d
        assert d["retention_curve"][0]["retention_percent"] == 100


# ---- YouTube ----
class TestYouTube:
    def test_connect_without_auth_returns_401(self, session):
        r = requests.post(
            f"{BASE_URL}/api/youtube/connect",
            json={"channel_url_or_handle": "@mkbhd"},
            timeout=15,
        )
        assert r.status_code == 401


# ---- Waitlist ----
class TestWaitlist:
    def test_valid_email(self, session):
        r = session.post(f"{BASE_URL}/api/waitlist", json={"email": "TEST_user+wl@example.com"})
        assert r.status_code == 200, r.text
        assert r.json().get("ok") is True

    def test_invalid_email_no_at(self, session):
        r = session.post(f"{BASE_URL}/api/waitlist", json={"email": "not-an-email"})
        assert r.status_code == 400


# ---- Auth ----
class TestAuth:
    def test_session_without_header_returns_400(self, session):
        r = requests.post(f"{BASE_URL}/api/auth/session", timeout=15)
        assert r.status_code == 400

    def test_session_with_invalid_sid_returns_401(self):
        r = requests.post(
            f"{BASE_URL}/api/auth/session",
            headers={"X-Session-ID": "definitely-not-a-real-sid-xyz123"},
            timeout=20,
        )
        assert r.status_code == 401
