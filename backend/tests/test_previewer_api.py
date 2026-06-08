"""Backend API tests for PreViewers app."""
import io
import os
import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "https://retention-predictor-1.preview.emergentagent.com").rstrip("/")

# Sample 200+ char tutorial script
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


@pytest.fixture(scope="session")
def session():
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    return s


# ROOT
class TestRoot:
    def test_root_returns_message_and_model(self, session):
        r = session.get(f"{BASE_URL}/api/")
        assert r.status_code == 200, r.text
        data = r.json()
        assert "message" in data
        assert "model" in data
        assert data["model"] == "claude-sonnet-4-5-20250929"


# /analyze validation
class TestAnalyzeValidation:
    def test_too_short_returns_400(self, session):
        r = session.post(f"{BASE_URL}/api/analyze", json={"script": "short"})
        assert r.status_code == 400
        body = r.json()
        detail = str(body.get("detail", "")).lower()
        assert "too short" in detail or "minimum" in detail

    def test_too_long_returns_400(self, session):
        long_script = "a" * 50001
        r = session.post(f"{BASE_URL}/api/analyze", json={"script": long_script})
        assert r.status_code == 400
        detail = str(r.json().get("detail", "")).lower()
        assert "too long" in detail or "maximum" in detail


# /analyze happy path
class TestAnalyzeHappyPath:
    def test_valid_script_returns_full_schema(self, session):
        r = session.post(
            f"{BASE_URL}/api/analyze",
            json={"script": TUTORIAL_SCRIPT, "creator_context": "Tech tutorial channel"},
            timeout=120,
        )
        assert r.status_code == 200, r.text
        d = r.json()
        # Top-level fields
        for k in [
            "overall_score",
            "first_30s_retention_percent",
            "estimated_avg_view_duration_seconds",
            "estimated_video_length_seconds",
            "retention_curve",
            "critical_moments",
            "section_scores",
            "recommendations",
            "summary_paragraph",
        ]:
            assert k in d, f"missing {k}"
        assert 0 <= d["overall_score"] <= 100
        assert isinstance(d["summary_paragraph"], str) and len(d["summary_paragraph"]) >= 50

        # retention_curve
        curve = d["retention_curve"]
        assert isinstance(curve, list) and len(curve) >= 3
        assert curve[0]["time_seconds"] == 0
        assert curve[0]["retention_percent"] == 100

        # critical_moments
        allowed_types = {"slow_hook", "off_topic", "dead_zone", "confusing", "repetitive", "spike", "strong_moment"}
        allowed_sev = {"high", "medium", "low"}
        for cm in d["critical_moments"]:
            assert {"timestamp_seconds", "timestamp_label", "type", "severity", "description", "suggestion"} <= set(cm.keys())
            assert cm["type"] in allowed_types
            assert cm["severity"] in allowed_sev

        # section_scores
        for s in d["section_scores"]:
            assert {"name", "start_seconds", "end_seconds", "score", "notes"} <= set(s.keys())

        # recommendations
        recs = d["recommendations"]
        assert isinstance(recs, list) and len(recs) > 0
        for rec in recs:
            assert {"title", "description", "impact"} <= set(rec.keys())
            assert rec["impact"] in {"low", "medium", "high"}
        # priority sorted ascending if present
        priorities = [r.get("priority") for r in recs if r.get("priority") is not None]
        if len(priorities) >= 2:
            assert priorities == sorted(priorities)


# /transcribe validation
class TestTranscribeValidation:
    def test_unsupported_file_type_rejected(self, session):
        files = {"file": ("notes.txt", io.BytesIO(b"hello world this is a text file"), "text/plain")}
        # Drop content-type for multipart
        r = requests.post(f"{BASE_URL}/api/transcribe", files=files, timeout=30)
        assert r.status_code == 400
        detail = str(r.json().get("detail", "")).lower()
        assert "unsupported" in detail or "use mp4" in detail

    def test_max_size_logic_in_code(self):
        # Verify validation logic in code without uploading 25MB
        import re
        src = open("/app/backend/server.py").read()
        assert "MAX_FILE_SIZE_MB = 25" in src
        assert re.search(r"size_mb\s*>\s*MAX_FILE_SIZE_MB", src)


# /analyze_with_visual
class TestAnalyzeWithVisual:
    def test_empty_frames_works(self, session):
        r = session.post(
            f"{BASE_URL}/api/analyze_with_visual",
            json={"script": TUTORIAL_SCRIPT, "frames": []},
            timeout=120,
        )
        assert r.status_code == 200, r.text
        d = r.json()
        assert "overall_score" in d
        assert "retention_curve" in d
        assert len(d["retention_curve"]) >= 3
        assert d["retention_curve"][0]["retention_percent"] == 100
