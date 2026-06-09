# PreViewers - Product Requirements Doc

## Original Problem Statement
PreViewers: a pre-upload YouTube retention predictor. Creators paste a script, upload a video, drop an editor project file (XML/EDL), or connect their YouTube channel and receive an AI-generated retention forecast *before* upload.

User choices: React + FastAPI + MongoDB. Claude Sonnet 4.5 + Whisper via Emergent Universal LLM key. Notion-style minimalist aesthetic. v2 rebuild reframed for honesty (Risk Score + qualitative findings, retention curve marked as directional estimate).

## v2 Architecture (2026-02-09)
- **Backend** (`/app/backend/`):
  - `server.py` — FastAPI routes (`/api/auth/*`, `/api/analyze`, `/api/analyze_with_visual`, `/api/transcribe`, `/api/parse_project`, `/api/analyze_project`, `/api/youtube/*`, `/api/waitlist`, `/api/analyses`)
  - `project_parser.py` — real parsers for Premiere XML / FCPX / DaVinci XML / EDL. Returns cut points, shot lengths, hook density, pacing changes.
  - `youtube_client.py` — public YouTube Data API v3 client. Requires `YOUTUBE_API_KEY` env (gracefully returns 503 with instructions if unset).
- **Frontend** (`/app/frontend/src/`):
  - Single-page landing+app hybrid (sidebar removed)
  - `TopNav` + `Hero` + `HowItWorks` + `InputSection` (4 tabs) + Results + `PricingSection` + `Footer`
  - React Query for auth + YouTube profile (avoids lint pitfalls and gives free cache)
  - Safe `readResponse(resp)` helper in `lib/http.js` — fixes "body stream already read"
- **Auth**: Emergent-managed Google Auth via `/api/auth/session` (exchanges X-Session-ID for httponly cookie).
- **Persistence**: Authed users have analyses saved to `db.analyses`; YouTube channel profile cached in `db.channel_profiles`; waitlist in `db.waitlist`.

## User Persona
- YouTube creators (1k–500k subs) who want signal before upload AND don't want to be lied to by an AI claiming "72% retention" with no evidence.

## Core Requirements (v2)
- **Risk Score (0-10)** is the headline output, not a retention percentage
- Sub-scores 0-100: hook, pacing, curiosity, boredom (lower=better)
- Retention curve labeled "directional estimate" (never claimed as precise)
- Qualitative findings as plain-language bullets ("Hook too slow", "35% likely bored at 1:20")
- Section breakdown + priority-sorted recommendations
- Honest summary paragraph that acknowledges uncertainty

## v2 — What's been implemented (2026-02-09)
- ✅ 4 input methods: paste script, upload video (Whisper + frames), editor file (XML/EDL parsers), connect YouTube
- ✅ Sidebar removed; single-page landing+app hybrid
- ✅ Risk Score donut + 4 sub-score cards + curve marked directional
- ✅ Emergent Google Auth wired (sign-in, /auth/me, /auth/session, /auth/logout, cookie-based)
- ✅ YouTube Data API v3 integration (channel + 25 videos + derived profile; graceful 503 if no API key)
- ✅ Premiere XML / FCPX / DaVinci XML / EDL real parsers (record-time offset normalized in EDL)
- ✅ Pricing section with Free + Premium "Coming soon" waitlist
- ✅ "body stream already read" fixed via single-read safe response helper
- ✅ Script limit raised from 50k → 200k chars (~30k words, ~3-hour videos)
- ✅ Word count, est duration, speaking pace live preview in script tab
- ✅ Example script presets (tech tutorial / story vlog / listicle)
- ✅ Testing: 18/18 backend pytest pass + full frontend E2E pass

## Prioritized backlog
- P1 — Wire Stripe (test key already available in env) to convert "Coming soon" Premium into paid
- P1 — Save unauth analyses to localStorage so refresh doesn't lose them
- P1 — YouTube Analytics API OAuth (currently public data only — Analytics needs verified OAuth which takes weeks)
- P2 — Thumbnail upload + scoring (vision call on thumbnail)
- P2 — Title scoring vs creator baseline (already partially implemented via top_title_keywords)
- P2 — A/B compare two scripts side-by-side
- P2 — Export analysis as PDF / shareable public link
- P3 — Team collaboration / multi-user workspaces
- P3 — Multilingual support

## Next tasks
- Add YOUTUBE_API_KEY to .env when user provides one (free from Google Cloud Console)
- Convert Premium waitlist → Stripe paid plan when user is ready
- Add shareable link feature (`/share/:id`) so creators can hand reports to editors
