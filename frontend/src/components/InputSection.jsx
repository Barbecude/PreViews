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
  Eye,
} from "lucide-react";
import { postFormData, postJson, getJson, BACKEND } from "@/lib/http";
import { EXAMPLE_SCRIPTS } from "@/lib/examples";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";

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
    <div className="flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground">
      <span>{chars.toLocaleString()} chars</span>
      <span className="text-muted">·</span>
      <span>{words.toLocaleString()} words</span>
      <span className="text-muted">·</span>
      <span>~{dur}</span>
      <span className="text-muted">·</span>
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
      <Loader2 size={32} className="animate-spin text-primary" />
      <span className="text-sm text-muted-foreground">{TRANSCRIBE_STAGES[stage]}</span>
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
    <section id="analyze" className="bg-background">
      <div className="max-w-[680px] mx-auto px-4 sm:px-8 py-12 sm:py-20">
        <div className="mb-10">
          <h1 className="text-3xl sm:text-4xl font-bold text-foreground tracking-tight leading-tight mb-2">
            Spot Where Your Video Drops Attention
          </h1>
          <p className="text-sm sm:text-base text-muted-foreground leading-relaxed max-w-xl">
            Simulate viewers to find which minutes lose retention and fix them before your video ever hits YouTube.
          </p>
        </div>

        <Tabs value={tab} onValueChange={setTab} className="w-full">
          {/* Tab switcher */}
          <div className="flex justify-center mb-6">
            <TabsList className="grid w-full max-w-[300px] grid-cols-2 rounded-full h-10">
              <TabsTrigger value="video" className="rounded-full text-[13px] font-semibold">Video</TabsTrigger>
              <TabsTrigger value="script" className="rounded-full text-[13px] font-semibold">Script</TabsTrigger>
            </TabsList>
          </div>

          <TabsContent value="video" className="mt-0 outline-none">
            <div
              className={`relative border rounded-xl transition-all duration-200 ${
                dragOver ? "border-primary bg-primary/5" : "border-border/50 bg-secondary/30 hover:border-border"
              }`}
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
                    <div className="mt-4 text-xs text-muted-foreground">{videoFile.name}</div>
                  )}
                </div>
              ) : videoData ? (
                /* File uploaded state */
                <div className="flex flex-col items-center justify-center py-10 px-6">
                  <div className="w-14 h-14 rounded-full bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center mb-3">
                    <CheckCircle2 size={24} className="text-emerald-500" />
                  </div>
                  <div className="flex items-center gap-2 mb-1">
                    <FileVideo size={14} className="text-primary" />
                    <span className="text-sm font-semibold text-foreground truncate max-w-[280px]">
                      {videoFile?.name || "Video uploaded"}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 text-xs text-muted-foreground">
                    {videoData.duration_seconds && <span>{fmtDur(videoData.duration_seconds)}</span>}
                    {videoData.frame_count > 0 && <span>{videoData.frame_count} frames</span>}
                    {videoData.transcript && <span>Transcript ✓</span>}
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={removeVideo}
                    className="mt-3 text-xs text-muted-foreground hover:text-destructive transition-colors h-8"
                  >
                    <X size={12} className="mr-1" /> Remove
                  </Button>
                </div>
              ) : (
                /* Empty drop zone */
                <button
                  onClick={() => videoInputRef.current?.click()}
                  disabled={!!loading}
                  className="w-full flex flex-col items-center justify-center py-16 px-6 cursor-pointer group rounded-xl"
                >
                  <div className="w-14 h-14 rounded-full bg-secondary border border-border flex items-center justify-center mb-4 group-hover:border-muted-foreground transition-all">
                    <Upload size={22} className="text-muted-foreground group-hover:text-foreground transition-colors" />
                  </div>
                  <span className="text-[15px] text-muted-foreground group-hover:text-foreground transition-colors">
                    Drop your video here
                  </span>
                  <span className="text-xs text-muted mt-1.5">
                    MP4, MOV, WebM · Max 25MB
                  </span>
                </button>
              )}
            </div>
          </TabsContent>

          <TabsContent value="script" className="mt-0 outline-none">
            {/* ─── Script textarea ────────────────────────────────────── */}
            <div className="rounded-xl border border-border/50 bg-secondary/30 focus-within:border-border transition-colors">
              <Textarea
                placeholder="Paste your script here…"
                value={script}
                onChange={(e) => setScript(e.target.value)}
                className="w-full min-h-[200px] bg-transparent border-none focus-visible:ring-0 resize-y shadow-none text-sm p-5 leading-relaxed placeholder:text-muted-foreground/60"
              />
              {script.length > 0 && (
                <div className="px-5 pb-3">
                  <ScriptStats script={script} />
                </div>
              )}
            </div>
            
            <div className="mt-8 text-center">
              <div className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider mb-3">
                Try a script example
              </div>
              <div className="flex flex-wrap justify-center gap-2">
                {EXAMPLE_SCRIPTS.map((ex, i) => (
                  <Button
                    key={i}
                    variant="outline"
                    size="sm"
                    onClick={() => loadExample(i)}
                    className="rounded-full h-8 text-xs font-medium text-muted-foreground hover:text-foreground"
                  >
                    {ex.name}
                  </Button>
                ))}
              </div>
            </div>
          </TabsContent>
        </Tabs>

        {/* Bottom bar: YouTube Connect + Model Selector + Analyze */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          {/* Left side: YouTube Connect */}
          <div className="flex items-center gap-2">
            {ytConnected && ytProfile ? (
              <Badge variant="outline" className="flex items-center gap-2 rounded-full px-3 py-1.5">
                <div className="relative">
                  {ytProfile.thumbnail ? (
                    <img src={ytProfile.thumbnail} alt="" className="w-5 h-5 rounded-full object-cover" />
                  ) : (
                    <Youtube size={14} className="text-destructive" />
                  )}
                  <div className="absolute -bottom-0.5 -right-0.5 w-2 h-2 bg-emerald-500 rounded-full border border-background" />
                </div>
                <span className="text-xs font-medium text-muted-foreground max-w-[100px] truncate">
                  {ytProfile.title || "Connected"}
                </span>
              </Badge>
            ) : (
              <Button
                variant="outline"
                size="sm"
                onClick={connectYouTube}
                className="rounded-full h-8 text-xs px-3.5 text-muted-foreground hover:text-foreground"
              >
                <Youtube size={15} className="text-red-500 mr-2" />
                Connect
              </Button>
            )}
          </div>

          {/* Right side: Model + Analyze */}
          <div className="flex items-center gap-2">
            {/* shadcn Select for Model */}
            <Select value={aiModel} onValueChange={setAiModel}>
              <SelectTrigger className="w-[180px] h-10 px-4 py-2 bg-secondary/50 border-border/50 hover:bg-secondary/80 rounded-lg text-xs font-medium">
                <SelectValue placeholder="Model" />
              </SelectTrigger>
              <SelectContent>
                {models.map((m) => (
                  <SelectItem key={m.value} value={m.value} className="text-xs">
                    {m.label}{m.free ? " (Free)" : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            
            {/* Analyze button */}
            <Button
              onClick={submit}
              disabled={!canSubmit}
              className="rounded-full h-9 px-5 text-sm font-medium"
            >
              {loading === "analyzing" ? (
                <>
                  <Loader2 size={16} className="animate-spin mr-2" />
                  Analyzing…
                </>
              ) : (
                <>
                  <Eye size={16} className="mr-2" />
                  Analyze
                </>
              )}
            </Button>
          </div>
        </div>

        {/* Error banner */}
        {error && (
          <Alert variant="destructive" className="mt-4 border-destructive/50 bg-destructive/10">
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription className="text-sm">{error}</AlertDescription>
          </Alert>
        )}
      </div>
    </section>
  );
}