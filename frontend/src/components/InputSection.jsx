import React, { useRef, useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  FileVideo,
  X,
  Loader2,
  Sparkles,
  ChevronDown,
  AlertTriangle,
  Send,
  CheckCircle2,
  Circle,
  Youtube,
  FileText,
  Cpu,
} from "lucide-react";
import { postFormData, postJson, getJson, BACKEND } from "@/lib/http";
import { EXAMPLE_SCRIPTS } from "@/lib/examples";

// ─── Helpers ─────────────────────────────────────────────────────────────────

function fmtDur(sec) {
  if (!sec) return "—";
  const m = Math.floor(sec / 60);
  const s = String(sec % 60).padStart(2, "0");
  return `${m}m ${s}s`;
}

// ─── Script stats bar ─────────────────────────────────────────────────────────

function ScriptStats({ script }) {
  const { chars, words, dur, pace } = useMemo(() => {
    const trimmed = (script || "").trim();
    const chars = trimmed.length;
    const words = trimmed ? trimmed.split(/\s+/).filter(Boolean).length : 0;
    const durationSec = Math.round((words / 145) * 60);
    let pace = "—";
    if (words > 0) {
      const wps = words / Math.max(1, durationSec);
      if (wps < 1.8) pace = "Conversational";
      else if (wps < 2.6) pace = "Standard";
      else pace = "Rapid";
    }
    return { chars, words, dur: fmtDur(durationSec), pace };
  }, [script]);

  return (
    <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#717171]">
      <span>{chars.toLocaleString()} chars</span>
      <span className="text-[#3f3f3f]">·</span>
      <span>{words.toLocaleString()} words</span>
      <span className="text-[#3f3f3f]">·</span>
      <span>~{dur}</span>
      <span className="text-[#3f3f3f]">·</span>
      <span>{pace}</span>
    </div>
  );
}

// ─── Signal indicator row ─────────────────────────────────────────────────────

function SignalBadge({ icon: Icon, label, active, detail }) {
  return (
    <div
      className={`flex items-center gap-1.5 text-[11px] font-medium px-2.5 py-1 rounded-full transition-colors ${
        active
          ? "bg-[#3EA6FF]/10 text-[#3EA6FF] border border-[#3EA6FF]/20"
          : "bg-[#1f1f1f] text-[#717171] border border-[#3f3f3f]"
      }`}
    >
      {active ? (
        <CheckCircle2 size={10} className="shrink-0" />
      ) : (
        <Circle size={10} className="shrink-0 opacity-50" />
      )}
      <Icon size={10} className="shrink-0" />
      <span>{label}</span>
      {detail && active && (
        <span className="opacity-60 font-normal">{detail}</span>
      )}
    </div>
  );
}

function SignalsPanel({ ytConnected, hasVideo, hasScript }) {
  const anyActive = ytConnected || hasVideo || hasScript;

  return (
    <div className="px-4 py-2.5 border-t border-[#3f3f3f] bg-[#1a1a1a] flex flex-wrap items-center gap-2">
      <span className="text-[10px] font-medium text-[#717171] mr-1 uppercase tracking-wider">
        Signals
      </span>
      <SignalBadge
        icon={Youtube}
        label="YouTube Analytics"
        active={ytConnected}
        detail={ytConnected ? "connected" : null}
      />
      <SignalBadge
        icon={FileVideo}
        label="Video"
        active={hasVideo}
        detail={hasVideo ? "uploaded" : null}
      />
      <SignalBadge
        icon={FileText}
        label="Script"
        active={hasScript}
      />
      {!anyActive && (
        <span className="text-[10px] text-[#717171] italic">
          Add a video or script to begin
        </span>
      )}
    </div>
  );
}

// ─── Transcription stage labels ───────────────────────────────────────────────

const TRANSCRIBE_STAGES = [
  "Uploading file…",
  "Extracting audio…",
  "Transcribing…",
  "Extracting frames…",
];

function TranscribeProgress() {
  const [stage, setStage] = useState(0);
  React.useEffect(() => {
    const interval = setInterval(() => {
      setStage((s) => Math.min(s + 1, TRANSCRIBE_STAGES.length - 1));
    }, 2200);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="flex items-center gap-2 bg-[#282828] border border-[#3EA6FF]/20 rounded-[6px] px-2.5 py-1.5">
      <Loader2 size={12} className="animate-spin text-[#3EA6FF] shrink-0" />
      <span className="text-[12px] text-[#aaaaaa]">{TRANSCRIBE_STAGES[stage]}</span>
    </div>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────

export default function InputSection({ onResult }) {
  const [script, setScript] = useState("");
  const [title, setTitle] = useState("");
  const [aiModel, setAiModel] = useState("gemini-2.5-flash");
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(null); // null | "transcribing" | "analyzing"

  const [videoFile, setVideoFile] = useState(null);
  const [videoData, setVideoData] = useState(null);
  const videoInputRef = useRef(null);

  // YouTube profile for signal indicator
  const { data: ytProfileData } = useQuery({
    queryKey: ["youtube-profile"],
    queryFn: async () => {
      try {
        const data = await getJson(`${BACKEND}/api/youtube/profile`);
        return data?.connected ? data.profile : null;
      } catch {
        return null;
      }
    },
    retry: false,
    staleTime: 60_000,
  });
  const ytConnected = !!ytProfileData;

  // ─── File handlers ──────────────────────────────────────────────────────────

  const handleVideoFile = async (file) => {
    if (!file) return;
    const ext = file.name.split(".").pop().toLowerCase();
    if (!["mp4", "mov", "webm", "m4a", "wav", "mp3"].includes(ext)) {
      setError("Unsupported file. Use MP4, MOV, WebM, M4A, WAV or MP3.");
      return;
    }
    setVideoFile(file);
    setVideoData(null);
    setError(null);
    setLoading("transcribing");
    try {
      const fd = new FormData();
      fd.append("file", file);
      const data = await postFormData(`${BACKEND}/api/transcribe`, fd);
      setVideoData(data);
      if (data.transcript) {
        setScript((prev) => (prev ? prev + "\n\n" + data.transcript : data.transcript));
      }
      if (!title) setTitle(file.name.replace(/\.[^/.]+$/, ""));
    } catch (e) {
      setError(e.message || "Transcription failed. Try again.");
      setVideoFile(null);
    } finally {
      setLoading(null);
    }
  };

  const removeVideo = () => {
    setVideoFile(null);
    setVideoData(null);
    if (videoInputRef.current) videoInputRef.current.value = "";
  };

  const loadExample = (i) => {
    const ex = EXAMPLE_SCRIPTS[i % EXAMPLE_SCRIPTS.length];
    setScript(ex.text);
    if (!title) setTitle(ex.name);
    setError(null);
  };

  // ─── Submit ──────────────────────────────────────────────────────────────────

  const submit = async () => {
    setError(null);
    if (!script.trim() && !videoData) {
      setError("Add a video or paste a script before analyzing.");
      return;
    }
    setLoading("analyzing");
    try {
      const result = await postJson(`${BACKEND}/api/analyze`, {
        script: script.trim() || undefined,
        video_upload_id: videoData?.upload_id || undefined,
        use_channel_profile: ytConnected,
        model: aiModel,
        title: title.trim() || undefined,
      });
      onResult({
        analysis: result,
        title: title.trim() || videoFile?.name || "Untitled Analysis",
        method: "unified",
      });
    } catch (e) {
      setError(e.message || "Analysis failed. Try again.");
    } finally {
      setLoading(null);
    }
  };

  const canSubmit = !loading && (script.trim().length >= 10 || !!videoData);
  const hasScript = script.trim().length >= 50;

  // ─── Drag and drop ────────────────────────────────────────────────────────

  const [dragOver, setDragOver] = useState(false);
  const handleDrop = (e) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) handleVideoFile(file);
  };

  // ─── Render ───────────────────────────────────────────────────────────────

  return (
    <section id="analyze" className="bg-[#0f0f0f]">
      <div className="max-w-[800px] mx-auto px-4 sm:px-8 py-12 sm:py-16">

        {/* Section header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center gap-2 bg-[#282828] border border-[#3f3f3f] rounded-full px-3 py-1 text-[11px] font-medium text-[#aaaaaa] mb-4">
            <Cpu size={11} className="text-[#3EA6FF]" />
            AI-powered retention forecast
          </div>
          <h2 className="text-3xl sm:text-[36px] font-bold text-[#f1f1f1] tracking-tight leading-tight">
            Analyze your content
          </h2>
          <p className="text-[13px] text-[#aaaaaa] mt-2 max-w-[440px] mx-auto">
            Upload a video for the most accurate analysis, or paste a raw
            script for a quick estimate.
          </p>
        </div>

        {/* Input card */}
        <div
          className={`bg-[#1f1f1f] border rounded-[12px] shadow-[0_2px_12px_rgba(0,0,0,0.5)] overflow-hidden flex flex-col transition-all duration-150 ${
            dragOver
              ? "border-[#3EA6FF] shadow-[0_0_0_3px_rgba(62,166,255,0.12)]"
              : "border-[#3f3f3f] focus-within:border-[#717171]"
          }`}
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={handleDrop}
        >
          {/* Title row */}
          <div className="px-4 py-3 border-b border-[#3f3f3f] bg-[#282828]">
            <input
              type="text"
              placeholder="Video title (optional)"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full bg-transparent border-none p-0 text-[14px] font-medium text-[#f1f1f1] placeholder:text-[#717171] focus:ring-0 outline-none"
            />
          </div>

          {/* Textarea */}
          <textarea
            placeholder={`Paste your script here… (Less Accurate)\n\nOr drop a video file anywhere on this card.`}
            value={script}
            onChange={(e) => setScript(e.target.value)}
            className="w-full min-h-[180px] p-4 text-[14px] leading-relaxed text-[#f1f1f1] bg-[#1f1f1f] placeholder:text-[#3f3f3f] border-none focus:ring-0 outline-none resize-y"
          />

          {/* Script stats */}
          {script.length > 0 && (
            <div className="px-4 pb-2">
              <ScriptStats script={script} />
            </div>
          )}

          {/* Attached file chips */}
          {(videoFile || loading === "transcribing") && (
            <div className="px-4 pb-2 flex flex-wrap gap-2">
              {loading === "transcribing" ? (
                <TranscribeProgress />
              ) : videoFile ? (
                <div className="flex items-center gap-2 bg-[#282828] border border-[#3EA6FF]/30 rounded-[6px] px-2.5 py-1.5 pr-1">
                  <FileVideo size={12} className="text-[#3EA6FF] shrink-0" />
                  <span className="text-[12px] font-medium text-[#3EA6FF] truncate max-w-[180px]">
                    {videoFile.name}
                  </span>
                  {videoData?.duration_seconds && (
                    <span className="text-[11px] text-[#3EA6FF]/60">
                      {fmtDur(videoData.duration_seconds)}
                    </span>
                  )}
                  {videoData?.frame_count > 0 && (
                    <span className="text-[10px] text-[#3EA6FF]/50">
                      {videoData.frame_count} frames
                    </span>
                  )}
                  <button
                    onClick={removeVideo}
                    className="p-1 hover:bg-[#3f3f3f] rounded-[4px] text-[#3EA6FF]/60 hover:text-[#3EA6FF] transition-colors ml-1"
                  >
                    <X size={11} />
                  </button>
                </div>
              ) : null}
            </div>
          )}

          {/* Signals panel */}
          <SignalsPanel
            ytConnected={ytConnected}
            hasVideo={!!videoData}
            hasScript={hasScript}
          />

          {/* Toolbar */}
          <div className="px-3 py-2.5 bg-[#282828] border-t border-[#3f3f3f] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1">
              {/* Video upload button */}
              <input
                type="file"
                ref={videoInputRef}
                className="hidden"
                accept="video/mp4,video/quicktime,video/webm,audio/mp4,audio/wav,audio/mpeg"
                onChange={(e) => handleVideoFile(e.target.files?.[0])}
              />
              <button
                onClick={() => videoInputRef.current?.click()}
                disabled={!!loading}
                className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#aaaaaa] hover:text-[#f1f1f1] px-2 py-1.5 rounded-[6px] hover:bg-[#3f3f3f] disabled:opacity-50 transition-colors"
                title="Upload video (.mp4, .mov, .webm) for Vision analysis"
              >
                <FileVideo size={13} className="text-[#3EA6FF]" />
                <span className="hidden sm:inline">Upload video</span>
                <span className="text-[#717171] font-normal hidden sm:inline">
                  (recommended)
                </span>
              </button>
            </div>

            <div className="flex items-center gap-2">
              {/* Model selector */}
              <div className="relative flex items-center bg-[#1f1f1f] border border-[#3f3f3f] rounded-[6px] px-2 py-1.5 hover:border-[#717171] transition-colors">
                <Sparkles size={11} className="text-[#3EA6FF] mr-1.5 shrink-0" />
                <select
                  value={aiModel}
                  onChange={(e) => setAiModel(e.target.value)}
                  className="appearance-none bg-transparent border-none text-[12px] font-medium text-[#f1f1f1] pr-4 focus:ring-0 outline-none cursor-pointer"
                >
                  <option value="gemini-2.5-flash">Gemini 2.5 Flash</option>
                  <option value="gemini-2.5-pro">Gemini 2.5 Pro</option>
                </select>
                <ChevronDown
                  size={11}
                  className="absolute right-2 text-[#717171] pointer-events-none"
                />
              </div>

              {/* Analyze button */}
              <button
                onClick={submit}
                disabled={!canSubmit}
                className="inline-flex items-center gap-2 bg-[#3EA6FF] text-[#0f0f0f] px-4 py-1.5 rounded-[6px] text-[13px] font-bold hover:bg-[#65b8ff] active:bg-[#2a8de0] disabled:opacity-40 disabled:cursor-not-allowed transition-all"
              >
                {loading === "analyzing" ? (
                  <>
                    <Loader2 size={13} className="animate-spin" />
                    Analyzing…
                  </>
                ) : (
                  <>
                    <Send size={13} />
                    Analyze
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Error banner */}
        {error && (
          <div className="mt-4 p-3 bg-[#2a1010] border border-[#FF0000]/40 rounded-[8px] flex items-start gap-2.5">
            <AlertTriangle size={14} className="text-[#FF0000] mt-0.5 shrink-0" />
            <div>
              <span className="text-[13px] text-[#f1f1f1] font-medium">{error}</span>
            </div>
          </div>
        )}

        {/* YouTube connect nudge — shown when no channel connected */}
        {!ytConnected && (
          <div className="mt-4 p-3 bg-[#1f1f1f] border border-[#3f3f3f] rounded-[8px] flex items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <Youtube size={14} className="text-[#FF0000] mt-0.5 shrink-0" />
              <div>
                <div className="text-[12px] font-medium text-[#f1f1f1]">
                  Connect YouTube for richer analysis
                </div>
                <div className="text-[11px] text-[#717171] mt-0.5">
                  Real CTR, audience retention, and channel history will
                  personalize predictions.
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Example scripts */}
        <div className="mt-8 text-center">
          <div className="text-[11px] font-medium text-[#717171] uppercase tracking-wider mb-3">
            Try a script example
          </div>
          <div className="flex flex-wrap justify-center gap-2">
            {EXAMPLE_SCRIPTS.map((ex, i) => (
              <button
                key={i}
                onClick={() => loadExample(i)}
                className="text-[12px] font-medium text-[#aaaaaa] bg-[#282828] border border-[#3f3f3f] px-3 py-1.5 rounded-[20px] hover:text-[#f1f1f1] hover:bg-[#3f3f3f] hover:border-[#717171] transition-colors"
              >
                {ex.name}
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}