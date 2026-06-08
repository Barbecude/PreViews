# PreViewers - Product Requirements Doc

## Original Problem Statement
Build PreViewers: a pre-upload YouTube retention predictor. Creators paste a script (or upload a video file) and receive an AI-generated retention prediction *before* they upload. The app simulates how a virtual audience would behave — predicting drop-off timestamps, severity, and fixes.

User chose: React + FastAPI + MongoDB (instead of Next.js), Claude Sonnet 4.5 (`claude-sonnet-4-5-20250929`) via Emergent Universal LLM key, OpenAI Whisper via same key for transcription, session-only persistence, Notion-style minimalist UI.

## Architecture (v1, 2026-02-08)
- **Backend** (`/app/backend/server.py`, FastAPI):
  - `GET /api/` — health
  - `POST /api/analyze` — script text → Claude → RetentionAnalysis JSON
  - `POST /api/transcribe` — video/audio file (≤25MB) → Whisper verbose_json transcript + 6 sampled frames (ffmpeg) returned as base64 JPEG
  - `POST /api/analyze_with_visual` — script + frames → Claude vision call → RetentionAnalysis (visual energy informed)
  - Emergent integrations: `emergentintegrations.llm.chat.LlmChat` (Claude), `emergentintegrations.llm.openai.speech_to_text.OpenAISpeechToText` (Whisper).
  - ffmpeg installed system-wide for frame extraction.
- **Frontend** (CRA React, `/app/frontend/src`):
  - `Sidebar` collapsible Notion-style navigation
  - `HomeView` empty/landing state with CTA + history
  - `InputPanel` script/video tabs, drag-drop file upload, transcript preview
  - `ScoreSummary`, `RetentionChart` (Recharts area chart + reference dots), `CriticalMoments` (severity filters), `SectionScores` (Notion-style table), `RecommendationList`
  - Session-only history (in-memory state).

## User Persona
- YouTube creators (1k–500k subs) who want signal before upload, not weeks of analytics later.

## Core Requirements (static)
- Retention curve must start at 100% at t=0
- Critical moments with severity high/medium/low and actionable suggestions
- Section breakdown (Hook / Intro / Main / CTA)
- Priority-sorted recommendations with impact tags
- Summary verdict paragraph

## What's been implemented (2026-02-08)
- ✅ All 4 API endpoints, real Claude Sonnet 4.5 calls, real Whisper, frame extraction via ffmpeg
- ✅ Notion-style UI: collapsible sidebar, document editor input, results dashboard
- ✅ Drag-and-drop video upload + auto-transcription + transcript preview
- ✅ Recharts retention curve with severity-colored markers
- ✅ Critical moments filterable by severity
- ✅ Recommendations expand/collapse if >5
- ✅ Session history with sidebar entries
- ✅ Testing agent: 7/7 backend pytest pass, full E2E frontend pass

## Prioritized backlog
- P0 (already done) — script analyze, video upload + transcribe + analyze, retention chart, critical moments, sections, recommendations
- P1 — Persist analyses to MongoDB so users can revisit (currently session-only)
- P1 — A/B compare two scripts side-by-side (v2 in original spec)
- P1 — Multilingual support (v2)
- P2 — User accounts (Emergent Google Auth)
- P2 — Export analysis as PDF / shareable link
- P2 — Thumbnail analysis (vision call on uploaded thumbnail)
- P2 — Real YouTube API integration to compare prediction vs actual retention after upload

## Next tasks
- Wire MongoDB persistence (analyses collection) when user wants to keep history beyond a session
- Add export/share so creators can hand the analysis to their editor
- Optional: stream Claude tokens via SSE for a faster perceived response
