import React, { useRef, useState, useMemo, useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  FileVideo,
  X,
  Loader2,
  Sparkles,
  ChevronDown,
  AlertTriangle,
  Send,
  CheckCircle2,
  Youtube,
  FileText,
  Upload,
  Zap,
} from "lucide-react";
import { postFormData, postJson, getJson, BACKEND } from "@/lib/http";
import { EXAMPLE_SCRIPTS } from "@/lib/examples";
import { toast } from "sonner";

// ─── Model definitions ──────────────────────────────────────────────────────

const TEXT_MODELS = [
  { value: "gemini-2.5-flash", label: "Gemini 2.5 Flash", free: true },
  { value: "gemini-2.5-pro", label: "Gemini 2.5 Pro", free: true },
  { value: "claude-sonnet-4-20250514", label: "Claude Sonnet 4" },
  { value: "gpt-4o-mini", label: "GPT-4o Mini" },
  { value: "gpt-4o", label: "GPT-4o" },
];

const VISION_MODELS = [
  { value: "gemini-2.5-flash", label: "Gemini 2.5 Flash", free: true },
  { value: "gemini-2.5-pro", label: "Gemini 2.5 Pro", free: true },
  { value: "gpt-4o", label: "GPT-4o" },
];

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

// ─── Transcription stage labels ───────────────────────────────────────────────

const TRANSCRIBE_STAGES = [
  "Uploading file…",
  "Extracting audio…",
  "Transcribing…",
  "Extracting frames…",
];

function TranscribeProgress() {
  const [stage, setStage] = useState(0);
  useEffect(() => {
    const interval = setInterval(() => {
      setStage((s) => Math.min(s + 1, TRANSCRIBE_STAGES.length - 1));
    }, 2200);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="flex flex-col items-center gap-3">
      <Loader2 size={32} className="animate-spin text-[#3EA6FF]" />
      <span className="text-[14px] text-[#aaaaaa]">{TRANSCRIBE_STAGES[stage]}</span>
    </div>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────

export default function InputSection({ user, onResult }) {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState("video"); // "video" | "script"
  const [script, setScript] = useState("");
  const [title, setTitle] = useState("");
  const [aiModel, setAiModel] = useState("gemini-2.5-flash");
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(null); // null | "transcribing" | "analyzing"

  const [videoFile, setVideoFile] = useState(null);
  const [videoData, setVideoData] = useState(null);
  const videoInputRef = useRef(null);

  // YouTube profile
  const { data: ytProfileData } = useQuery({
    queryKey: ["youtube-profile"],
    queryFn: async () => {
      try {
        const data = await getJson(`${BACKEND}/api/youtube/profile`);
        return data?.connected ? data : null;
      } catch {
        return null;
      }
    },
    enabled: !!user,
    retry: false,
    staleTime: 60_000,
  });
  const ytConnected = !!ytProfileData;
  const ytProfile = ytProfileData?.profile || null;

  // Models list based on active tab
  const models = tab === "video" ? VISION_MODELS : TEXT_MODELS;

  // Reset model if switching tabs and current model isn't available
  useEffect(() => {
    const available = models.map((m) => m.value);
    if (!available.includes(aiModel)) {
      setAiModel("gemini-2.5-flash");
    }
  }, [tab, models, aiModel]);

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
    setTab("script");
  };

  // ─── YouTube connect ─────────────────────────────────────────────────────────

  const connectYouTube = async () => {
    try {
      const data = await getJson(`${BACKEND}/api/oauth/youtube/auth`);
      if (data.auth_url) {
        window.location.href = data.auth_url;
      } else {
        toast.error("Failed to get YouTube auth URL");
      }
    } catch (e) {
      if (e.name === "AbortError" || e.message?.includes("aborted")) return;
      console.error(e);
      toast.error(e.message || "Failed to initiate YouTube connection");
    }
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

      // Build signal description
      const signalParts = [];
      if (videoData) signalParts.push("Video");
      if (script.trim()) signalParts.push("Script");
      if (ytConnected) signalParts.push("YouTube Analytics");

      onResult({
        analysis: result,
        title: title.trim() || videoFile?.name || "Untitled Analysis",
        method: signalParts.join(" + ") || "unified",
      });
    } catch (e) {
      setError(e.message || "Analysis failed. Try again.");
    } finally {
      setLoading(null);
    }
  };

  const canSubmit = !loading && (script.trim().length >= 10 || !!videoData);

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
      <div className="max-w-[680px] mx-auto px-4 sm:px-8 py-12 sm:py-20">
        {/* Title */}
      <div className="text-center mb-10">
  <h1
    className="text-[42px] sm:text-[52px] font-bold text-[#f1f1f1] tracking-tight leading-[1.1]"
    style={{ fontFamily: "'Inter', sans-serif" }}
  >
    Spot Where Your Video Drops Attention
  </h1>

  <h2
    className="mt-4 text-[16px] sm:text-[18px] text-[#9ca3af] leading-relaxed max-w-xl mx-auto"
    style={{ fontFamily: "'Inter', sans-serif" }}
  >
Simulate viewers to find which minutes lose retention and fix them before your video ever hits YouTube.
  </h2>
</div>

        {/* Tab switcher */}
        <div className="flex justify-center mb-6">
          <div className="inline-flex items-center bg-[#1f1f1f] border border-[#3f3f3f] rounded-full p-[3px]">
            <button
              onClick={() => setTab("video")}
              className={`px-5 py-1.5 rounded-full text-[13px] font-semibold transition-all duration-200 ${
                tab === "video"
                  ? "bg-[#f1f1f1] text-[#0f0f0f] shadow-sm"
                  : "text-[#aaaaaa] hover:text-[#f1f1f1]"
              }`}
            >
              Video
            </button>
            <button
              onClick={() => setTab("script")}
              className={`px-5 py-1.5 rounded-full text-[13px] font-semibold transition-all duration-200 ${
                tab === "script"
                  ? "bg-[#f1f1f1] text-[#0f0f0f] shadow-sm"
                  : "text-[#aaaaaa] hover:text-[#f1f1f1]"
              }`}
            >
              Script
            </button>
          </div>
        </div>

        {/* Input area */}
        {tab === "video" ? (
          /* ─── Video drop zone ───────────────────────────────────── */
          <div
            className={`relative rounded-[12px] transition-all duration-200 ${
              dragOver
                ? "border-[#3EA6FF] bg-[#3EA6FF]/5 shadow-[0_0_0_3px_rgba(62,166,255,0.15)]"
                : "border-[#3f3f3f] bg-[#1a1a1a] hover:border-[#717171]"
            }`}
            style={{ border: "2px dashed" }}
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={handleDrop}
          >
            <input
              type="file"
              ref={videoInputRef}
              className="hidden"
              accept="video/mp4,video/quicktime,video/webm,audio/mp4,audio/wav,audio/mpeg"
              onChange={(e) => handleVideoFile(e.target.files?.[0])}
            />

            {loading === "transcribing" ? (
              /* Transcribing state */
              <div className="flex flex-col items-center justify-center py-16 px-6">
                <TranscribeProgress />
                {videoFile && (
                  <div className="mt-4 text-[12px] text-[#717171]">{videoFile.name}</div>
                )}
              </div>
            ) : videoData ? (
              /* File uploaded state */
              <div className="flex flex-col items-center justify-center py-10 px-6">
                <div className="w-14 h-14 rounded-full bg-[#173B25] border border-[#4CAF50]/30 flex items-center justify-center mb-3">
                  <CheckCircle2 size={24} className="text-[#4CAF50]" />
                </div>
                <div className="flex items-center gap-2 mb-1">
                  <FileVideo size={14} className="text-[#3EA6FF]" />
                  <span className="text-[14px] font-semibold text-[#f1f1f1] truncate max-w-[280px]">
                    {videoFile?.name || "Video uploaded"}
                  </span>
                </div>
                <div className="flex items-center gap-3 text-[12px] text-[#aaaaaa]">
                  {videoData.duration_seconds && <span>{fmtDur(videoData.duration_seconds)}</span>}
                  {videoData.frame_count > 0 && <span>{videoData.frame_count} frames</span>}
                  {videoData.transcript && <span>Transcript ✓</span>}
                </div>
                <button
                  onClick={removeVideo}
                  className="mt-3 inline-flex items-center gap-1 text-[12px] text-[#717171] hover:text-[#FF0000] transition-colors"
                >
                  <X size={12} /> Remove
                </button>
              </div>
            ) : (
              /* Empty drop zone */
              <button
                onClick={() => videoInputRef.current?.click()}
                disabled={!!loading}
                className="w-full flex flex-col items-center justify-center py-16 px-6 cursor-pointer group"
              >
                <div className="w-14 h-14 rounded-full bg-[#282828] border border-[#3f3f3f] flex items-center justify-center mb-4 group-hover:border-[#717171] group-hover:bg-[#3f3f3f] transition-all">
                  <Upload size={22} className="text-[#717171] group-hover:text-[#f1f1f1] transition-colors" />
                </div>
                <span className="text-[15px] text-[#717171] group-hover:text-[#aaaaaa] transition-colors">
                  Drop your video here
                </span>
                <span className="text-[12px] text-[#3f3f3f] mt-1.5">
                  MP4, MOV, WebM · Max 25MB
                </span>
              </button>
            )}
          </div>
        ) : (
          /* ─── Script textarea ────────────────────────────────────── */
          <div className="rounded-[12px] border border-[#3f3f3f] bg-[#1a1a1a] overflow-hidden focus-within:border-[#717171] transition-colors">
            <textarea
              placeholder="Paste your script here…"
              value={script}
              onChange={(e) => setScript(e.target.value)}
              className="w-full min-h-[200px] p-5 text-[14px] leading-relaxed text-[#f1f1f1] bg-transparent placeholder:text-[#3f3f3f] border-none focus:ring-0 outline-none resize-y"
            />
            {script.length > 0 && (
              <div className="px-5 pb-3">
                <ScriptStats script={script} />
              </div>
            )}
          </div>
        )}

        {/* Bottom bar: YouTube Connect + Model Selector + Analyze */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          {/* Left side: YouTube Connect */}
          <div className="flex items-center gap-2">
            {ytConnected && ytProfile ? (
              <div className="flex items-center gap-2 bg-[#1f1f1f] border border-[#3f3f3f] rounded-full px-3 py-1.5">
                <div className="relative">
                  {ytProfile.thumbnail ? (
                    <img src={ytProfile.thumbnail} alt="" className="w-5 h-5 rounded-full object-cover" />
                  ) : (
                    <Youtube size={14} className="text-[#FF0000]" />
                  )}
                  <div className="absolute -bottom-0.5 -right-0.5 w-2 h-2 bg-[#4CAF50] rounded-full border border-[#0f0f0f]" />
                </div>
                <span className="text-[12px] font-medium text-[#aaaaaa] max-w-[100px] truncate">
                  {ytProfile.title || "Connected"}
                </span>
              </div>
            ) : (
              <button
                onClick={connectYouTube}
                className="inline-flex items-center gap-2 bg-[#1f1f1f] border border-[#3f3f3f] text-[#aaaaaa] hover:text-[#f1f1f1] hover:border-[#717171] px-3.5 py-1.5 rounded-full text-[13px] font-medium transition-colors"
              >
                <Youtube size={15} className="text-[#FF0000]" />
                Connect
              </button>
            )}
          </div>

          {/* Right side: Model + Analyze */}
          <div className="flex items-center gap-2">
            {/* Model selector */}
            <div className="relative flex items-center bg-[#1f1f1f] border border-[#3f3f3f] rounded-full px-3 py-1.5 hover:border-[#717171] transition-colors">
              <Sparkles size={11} className="text-[#3EA6FF] mr-1.5 shrink-0" />
              <select
                value={aiModel}
                onChange={(e) => setAiModel(e.target.value)}
                className="appearance-none bg-transparent border-none text-[12px] font-medium text-[#f1f1f1] pr-4 focus:ring-0 outline-none cursor-pointer"
              >
                {models.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}{m.free ? " (Free)" : ""}
                  </option>
                ))}
              </select>
              <ChevronDown
                size={11}
                className="absolute right-2.5 text-[#717171] pointer-events-none"
              />
            </div>

            {/* Analyze button */}
            <button
              onClick={submit}
              disabled={!canSubmit}
              className="inline-flex items-center gap-2 bg-[#3EA6FF] text-[#0f0f0f] px-5 py-1.5 rounded-full text-[13px] font-bold hover:bg-[#65b8ff] active:bg-[#2a8de0] disabled:opacity-40 disabled:cursor-not-allowed transition-all"
            >
              {loading === "analyzing" ? (
                <>
                  <Loader2 size={13} className="animate-spin" />
                  Analyzing…
                </>
              ) : (
                <>
                  <Zap size={13} />
                  Analyze
                </>
              )}
            </button>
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

        {/* Example scripts (shown in script tab) */}
        {tab === "script" && (
          <div className="mt-8 text-center">
            <div className="text-[11px] font-medium text-[#717171] uppercase tracking-wider mb-3">
              Try a script example
            </div>
            <div className="flex flex-wrap justify-center gap-2">
              {EXAMPLE_SCRIPTS.map((ex, i) => (
                <button
                  key={i}
                  onClick={() => loadExample(i)}
                  className="text-[12px] font-medium text-[#aaaaaa] bg-[#1f1f1f] border border-[#3f3f3f] px-3 py-1.5 rounded-full hover:text-[#f1f1f1] hover:bg-[#282828] hover:border-[#717171] transition-colors"
                >
                  {ex.name}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}