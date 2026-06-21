import React, { useRef, useState, useMemo, useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { FFmpeg } from "@ffmpeg/ffmpeg";
import { fetchFile } from "@ffmpeg/util";
import {
  FileVideo,
  X,
  Loader2,
  Sparkles,
  ChevronDown,
  AlertTriangle,
  Send,
  CheckCircle2,
  Activity,
  Play,
  Type,
  Upload,
  Zap,
  Eye,
  Lock,
} from "lucide-react";
import { postFormData, postJson, getJson, BACKEND } from "@/lib/http";
import { EXAMPLE_SCRIPTS } from "@/lib/examples";
import { toast } from "sonner";

import { useTranslation } from "@/hooks/useTranslation";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { useRouter } from "next/navigation";
import Aurora from "./Aurora";
import RetentionChart from "@/components/RetentionChart";

// ─── Dummy Data for Preview ────────────────────────────────────────────────
const DUMMY_RETENTION_DATA = [
  { time_seconds: 0, retention_percent: 100 },
  { time_seconds: 30, retention_percent: 92 },
  { time_seconds: 60, retention_percent: 88 },
  { time_seconds: 90, retention_percent: 85 },
  { time_seconds: 120, retention_percent: 80 },
  { time_seconds: 135, retention_percent: 55 },
  { time_seconds: 150, retention_percent: 52 },
  { time_seconds: 180, retention_percent: 49 },
  { time_seconds: 210, retention_percent: 45 },
];

const DUMMY_MOMENTS = [
  { timestamp_seconds: 135, severity: "high" }
];

// ─── Model definitions ──────────────────────────────────────────────────────

const TEXT_MODELS = [
  { value: "gemini-2.5-flash", label: "Gemini 2.5 Flash", free: true, icon: "/icon/gemini.png" },
  { value: "gemini-2.5-pro", label: "Gemini 2.5 Pro", free: true, icon: "/icon/gemini.png" },
  { value: "llama-3.3-70b-versatile", label: "Llama 3.3 70B", free: true, icon: "/icon/llama.png" },
  { value: "claude-sonnet-4-20250514", label: "Claude Sonnet 4", free: true, icon: "/icon/claude.png" },
  { value: "gpt-4o-mini", label: "GPT-4o Mini", icon: "/icon/openai.png" },
  { value: "gpt-4o", label: "GPT-4o", icon: "/icon/openai.png" },
];

const VISION_MODELS = [
  { value: "gemini-2.5-flash", label: "Gemini 2.5 Flash", free: true, icon: "/icon/gemini.png" },
  { value: "gemini-2.5-pro", label: "Gemini 2.5 Pro", free: true, icon: "/icon/gemini.png" },
  { value: "llama-3.2-11b-vision-preview", label: "Llama 3.2 11B Vision", free: true, icon: "/icon/llama.png" },
  { value: "claude-sonnet-4-20250514", label: "Claude Sonnet 4", free: true, icon: "/icon/claude.png" },
  { value: "gpt-4o", label: "GPT-4o", icon: "/icon/openai.png" },
];

// ─── Helpers ─────────────────────────────────────────────────────────────────

function fmtDur(sec) {
  if (!sec) return "—";
  const m = Math.floor(sec / 60);
  const s = String(sec % 60).padStart(2, "0");
  return `${m}m ${s}s`;
}

const extractFrames = (file, intervalSeconds = 5) => {
  return new Promise((resolve, reject) => {
    const video = document.createElement("video");
    video.preload = "metadata";
    video.src = URL.createObjectURL(file);
    video.muted = true;
    video.playsInline = true;

    video.onloadedmetadata = () => {
      const duration = video.duration;
      const frames = [];
      let currentTime = 0;

      const canvas = document.createElement("canvas");
      const ctx = canvas.getContext("2d");

      // Limit total frames to avoid huge payloads (e.g. max 30 frames)
      const step = Math.max(intervalSeconds, duration / 30);
      
      const captureFrame = () => {
        if (currentTime >= duration || frames.length >= 30) {
          URL.revokeObjectURL(video.src);
          resolve(frames);
          return;
        }
        video.currentTime = currentTime;
      };

      video.onseeked = () => {
        // resize to max 512x512
        const scale = Math.min(512 / video.videoWidth, 512 / video.videoHeight, 1);
        canvas.width = video.videoWidth * scale;
        canvas.height = video.videoHeight * scale;
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        
        frames.push({
          timestamp_seconds: currentTime,
          b64: canvas.toDataURL("image/jpeg", 0.6).replace(/^data:image\/jpeg;base64,/, "")
        });
        
        currentTime += step;
        captureFrame();
      };

      video.onerror = () => reject(new Error("Error loading video for frame extraction"));
      captureFrame();
    };
  });
};

const extractAudio = async (file, onProgress) => {
  const ffmpeg = new FFmpeg();
  ffmpeg.on('progress', ({ progress }) => onProgress(progress));

  await ffmpeg.load({
    coreURL: 'https://unpkg.com/@ffmpeg/core@0.12.6/dist/umd/ffmpeg-core.js',
    wasmURL: 'https://unpkg.com/@ffmpeg/core@0.12.6/dist/umd/ffmpeg-core.wasm',
  });

  const outputName = 'output.mp3';

  try {
    await ffmpeg.createDir('/mnt');
    await ffmpeg.mount('WORKERFS', { files: [file] }, '/mnt');
    const inputName = `/mnt/${file.name}`;
    await ffmpeg.exec(['-i', inputName, '-vn', '-acodec', 'libmp3lame', '-ac', '1', '-ar', '8000', '-b:a', '8k', outputName]);
    await ffmpeg.unmount('/mnt');
  } catch (e) {
    console.error("WORKERFS failed, falling back to fetchFile", e);
    const inputName = 'input' + file.name.substring(file.name.lastIndexOf('.'));
    await ffmpeg.writeFile(inputName, await fetchFile(file));
    await ffmpeg.exec(['-i', inputName, '-vn', '-acodec', 'libmp3lame', '-ac', '1', '-ar', '8000', '-b:a', '8k', outputName]);
  }

  const data = await ffmpeg.readFile(outputName);
  return new Blob([data.buffer], { type: 'audio/mp3' });
};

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

function TranscribeProgress({ progress }) {
  const { t } = useTranslation();
  const TRANSCRIBE_STAGES = [
    t('uploading_file'),
    t('watching_video'),
    t('listening_audio'),
    t('transcribing_media'),
  ];
  const [stage, setStage] = useState(0);
  useEffect(() => {
    const hasSeenPopup = localStorage.getItem("seen_real_audience_popup_v2");
    if (!hasSeenPopup) {
      setTimeout(() => {
        window.dispatchEvent(new Event("trigger_feature_popup"));
      }, 1500);
    }
    const interval = setInterval(() => {
      setStage((s) => {
        if (progress < 100) return 0;
        return Math.min(Math.max(s + 1, 1), TRANSCRIBE_STAGES.length - 1);
      });
    }, 2200);
    return () => clearInterval(interval);
  }, [progress]);

  return (
    <div className="flex flex-col items-center gap-3 w-full max-w-[200px] mx-auto">
      <Loader2 size={32} className="animate-spin text-primary" />
      <span className="text-sm text-muted-foreground text-center">
        {progress < 100 ? `${t('uploading_file')} ${progress}%` : TRANSCRIBE_STAGES[stage]}
      </span>
      {progress < 100 && (
        <div className="w-full bg-secondary rounded-full h-1.5 mt-1 overflow-hidden">
          <div className="bg-primary h-full transition-all duration-300" style={{ width: `${progress}%` }} />
        </div>
      )}
    </div>
  );
}

function AnalyzeProgress() {
  const { t } = useTranslation();
  const ANALYZE_STAGES = [
    t('reading_script'),
    t('evaluating_pacing'),
    t('analyzing_retention'),
    t('generating_recommendations'),
  ];
  const [stage, setStage] = useState(0);
  useEffect(() => {
    const interval = setInterval(() => {
      setStage((s) => Math.min(s + 1, ANALYZE_STAGES.length - 1));
    }, 2500);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="flex flex-col items-center justify-center gap-4 w-full py-12 animate-in fade-in zoom-in-95 duration-300">
      <Loader2 size={40} className="animate-spin text-primary" />
      <span className="text-sm sm:text-base font-medium text-foreground">
        {ANALYZE_STAGES[stage]}
      </span>
      <div className="w-full max-w-[250px] bg-secondary rounded-full h-1.5 overflow-hidden">
        <div className="w-1/2 bg-primary h-full rounded-full animate-[progress_1.5s_ease-in-out_infinite]" style={{
          animationName: "pulse-slide",
          animationDuration: "2s",
          animationIterationCount: "infinite"
        }} />
      </div>
      <style>{`
        @keyframes pulse-slide {
          0% { transform: translateX(-100%); width: 50%; }
          50% { width: 100%; }
          100% { transform: translateX(250%); width: 50%; }
        }
      `}</style>
    </div>
  );
}

export default function InputSection({ user, onResult }) {
  const { t, lang } = useTranslation();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState("video"); // "video" | "script"
  const [script, setScript] = useState("");
  const [title, setTitle] = useState("");
  const [aiModel, setAiModel] = useState("gemini-2.5-flash");
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(null); // null | "transcribing" | "analyzing"
  const [uploadProgress, setUploadProgress] = useState(0);

  const [videoFile, setVideoFile] = useState(null);
  const [videoData, setVideoData] = useState(null);
  const videoInputRef = useRef(null);
  const analyzeProgressRef = useRef(null);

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

  // Models list based on active tab and visual content
  const models = tab === "video" && (!videoData || videoData.has_visual) ? VISION_MODELS : TEXT_MODELS;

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
    if (!["mp4", "mov", "webm", "m4a", "wav", "mp3", "pdf"].includes(ext)) {
      setError("Unsupported file. Use MP4, MOV, WebM, M4A, WAV, MP3 or PDF.");
      return;
    }
    setVideoFile(file);
    setVideoData(null);
    setError(null);
    setUploadProgress(0);
    setLoading("transcribing");
    try {
      let fileToUpload = file;
      let extractedFrames = [];
      const isVideo = ["mp4", "mov", "webm"].includes(ext);

      if (isVideo) {
        setUploadProgress(2);
        try {
          extractedFrames = await extractFrames(file, 5);
          setUploadProgress(15);
          
          const audioBlob = await extractAudio(file, (p) => {
            setUploadProgress(15 + Math.floor(p * 35)); // 15 to 50
          });
          fileToUpload = new File([audioBlob], file.name.replace(/\.[^/.]+$/, ".mp3"), { type: "audio/mp3" });
        } catch (err) {
          console.error("Local extraction failed, falling back to direct upload:", err);
          // If FFmpeg fails (e.g. OOM), fallback to original file
        }
      }

      const MAX_CHUNK_SIZE = 3.5 * 1024 * 1024; // 3.5 MB

      if (fileToUpload.size > MAX_CHUNK_SIZE) {
        setUploadProgress(50);
        let chunks = [];
        for (let offset = 0; offset < fileToUpload.size; offset += MAX_CHUNK_SIZE) {
          chunks.push(fileToUpload.slice(offset, offset + MAX_CHUNK_SIZE, "audio/mp3"));
        }
        
        let allTranscripts = [];
        let totalDuration = 0;
        let lastUploadId = "";
        
        for (let i = 0; i < chunks.length; i++) {
          const chunkFile = new File([chunks[i]], `chunk${i}.mp3`, { type: "audio/mp3" });
          const fd = new FormData();
          fd.append("file", chunkFile);
          
          const chunkData = await postFormData(`${BACKEND}/api/transcribe`, fd, {
            onProgress: (percent) => {
              const base = 50 + (i / chunks.length) * 50;
              const added = (percent / 100) * (50 / chunks.length);
              setUploadProgress(Math.floor(base + added));
            }
          });
          
          allTranscripts.push(chunkData.transcript);
          totalDuration += chunkData.duration_seconds || 0;
          lastUploadId = chunkData.upload_id || lastUploadId;
          
          if (i < chunks.length - 1) {
            await new Promise(r => setTimeout(r, 2000));
          }
        }
        
        const finalData = {
          upload_id: lastUploadId || (window.crypto && window.crypto.randomUUID ? window.crypto.randomUUID().replace(/-/g, "") : "upload_" + Date.now()),
          transcript: allTranscripts.join(" "),
          duration_seconds: totalDuration,
          frame_count: extractedFrames.length,
          has_visual: isVideo,
          filename: file.name,
          frames: extractedFrames
        };
        
        setVideoData(finalData);
        if (finalData.transcript) {
          setScript((prev) => (prev ? prev + "\n\n" + finalData.transcript : finalData.transcript));
        }
        if (!title) setTitle(file.name.replace(/\.[^/.]+$/, ""));
      } else {
        const fd = new FormData();
        fd.append("file", fileToUpload);
        const data = await postFormData(`${BACKEND}/api/transcribe`, fd, {
          onProgress: (percent) => setUploadProgress(isVideo ? 50 + Math.floor(percent/2) : percent),
        });

        if (extractedFrames.length > 0) {
          data.frames = extractedFrames;
          data.has_visual = true;
        }

        setVideoData(data);
        if (data.transcript) {
          setScript((prev) => (prev ? prev + "\n\n" + data.transcript : data.transcript));
        }
        if (!title) setTitle(file.name.replace(/\.[^/.]+$/, ""));
      }
    } catch (e) {
      let errMsg = e.message || "Transcription failed. Try again.";
      if (errMsg.includes("429") || errMsg.includes("RESOURCE_EXHAUSTED") || errMsg.includes("Quota") || errMsg.includes("limit")) {
        errMsg = lang === "id" 
          ? "Sistem sedang limit (Gemini Free Tier). Tunggu sekitar 20 detik, lalu klik Coba Lagi."
          : "Gemini free tier rate limit exceeded. Please wait 20 seconds, then click Retry Upload.";
      }
      setError(errMsg);
      // Keep videoFile so the user can retry easily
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
      setError(t('error_no_signal'));
      return;
    }



    setLoading("analyzing");
    setTimeout(() => {
      analyzeProgressRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 100);
    try {
      const result = await postJson(`${BACKEND}/api/analyze`, {
        script: script.trim() || undefined,
        video_upload_id: videoData?.upload_id || undefined,
        frames: videoData?.frames || undefined,
        use_channel_profile: ytConnected,
        model: aiModel,
        title: title.trim() || undefined,
        language: lang,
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
        model: aiModel,
        videoFile: videoFile,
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
    <section id="analyze" className="bg-background relative">
      <div 
        className="fixed top-0 left-0 w-full h-[600px] pointer-events-none z-[0] opacity-40" 
        style={{ maskImage: "linear-gradient(to bottom, black 20%, transparent 100%)", WebkitMaskImage: "linear-gradient(to bottom, black 20%, transparent 100%)" }}
      >
        <Aurora
          colorStops={["#6366f1", "#000000", "#a855f7"]}
          blend={0.5}
          amplitude={1.0}
          speed={0.2}
        />
      </div>
      <div className="max-w-3xl mx-auto px-4 sm:px-8 pt-16 pb-24 sm:pt-28 sm:pb-32 relative z-10">
        <div className="mb-16 flex flex-col items-center text-center animate-in fade-in slide-in-from-bottom-4 duration-700">
          <Button 
            variant="outline"
            size="sm"
            onClick={() => router.push("/real-audience")}
            className="mb-8 rounded-full text-foreground hover:bg-accent hover:text-accent-foreground border-border/60 shadow-sm transition-all"
          >
            <Badge variant="secondary" className="mr-2 h-5 px-1.5 font-semibold">Baru</Badge>
            Audiens Asli, Retensi Asli. Coba Sekarang &rarr;
          </Button>
          
          <h1 className="text-4xl md:text-5xl lg:text-6xl font-extrabold text-foreground tracking-tight leading-[1.1] mb-6">
            {t('hero_title')}
          </h1>
          <p className="text-lg sm:text-xl text-muted-foreground leading-relaxed max-w-2xl">
            {t('hero_subtitle')}
          </p>

          <div className="flex items-center justify-center gap-3 mt-8">
            <div className="flex -space-x-3">
              <img className="w-9 h-9 rounded-full border-[3px] border-background object-cover" src="https://i.pravatar.cc/100?img=33" alt="Creator" />
              <img className="w-9 h-9 rounded-full border-[3px] border-background object-cover" src="https://i.pravatar.cc/100?img=47" alt="Creator" />
              <img className="w-9 h-9 rounded-full border-[3px] border-background object-cover" src="https://i.pravatar.cc/100?img=12" alt="Creator" />
              <img className="w-9 h-9 rounded-full border-[3px] border-background object-cover" src="https://i.pravatar.cc/100?img=41" alt="Creator" />
              <div className="w-9 h-9 rounded-full border-[3px] border-background bg-secondary flex items-center justify-center text-[10px] font-bold text-muted-foreground">+</div>
            </div>
            <div className="text-sm font-medium text-muted-foreground text-left leading-tight">
              Dipercaya oleh <span className="text-foreground font-bold">500+</span> creator<br/>
              untuk optimasi retensi.
            </div>
          </div>
          
          <Button 
            size="lg" 
            className="mt-10 rounded-full h-12 px-8 text-base font-bold shadow-xl"
            onClick={() => document.getElementById('upload-area')?.scrollIntoView({ behavior: 'smooth', block: 'center' })}
          >
            Mulai Analisis Gratis ↓
          </Button>
        </div>

        {/* Visual Payoff - Real Chart Preview */}
        <div className="w-full max-w-2xl mx-auto mb-16 relative animate-in fade-in zoom-in-95 duration-1000 delay-300">
          <div className="absolute inset-0 bg-primary/20 blur-3xl rounded-full" />
          <div className="relative rounded-2xl shadow-2xl overflow-hidden bg-card border border-border border-2 p-4">
            
            <div className="relative">
              <div className="pointer-events-none sm:pointer-events-auto">
                <RetentionChart data={DUMMY_RETENTION_DATA} criticalMoments={DUMMY_MOMENTS} previewMode={true} />
              </div>
              
              <div className="absolute top-2 left-1/2 -translate-x-1/2 bg-card border border-border shadow-md text-[10px] sm:text-xs font-medium px-3 py-1.5 rounded-md z-10 pointer-events-none flex items-center gap-1.5 whitespace-nowrap">
                <span className="text-muted-foreground">2:15</span>
                <div className="w-px h-3 bg-border mx-0.5"></div>
                <AlertTriangle size={14} className="text-destructive" />
                <span className="text-foreground">Penonton Bosan <span className="text-destructive font-bold">(-25%)</span></span>
              </div>
            </div>
            
          </div>
        </div>

        <div id="upload-area" className="scroll-mt-24">
          <Tabs value={tab} onValueChange={setTab} className="w-full">
            {/* Tab switcher */}
          <div className="flex justify-center mb-8">
            <TabsList className="flex w-full max-w-sm rounded-full bg-secondary/60 shadow-sm mx-auto">
              <TabsTrigger value="video" className="flex-1 rounded-full h-full text-sm font-medium">{t('tab_media')}</TabsTrigger>
              <TabsTrigger value="script" className="flex-1 rounded-full h-full text-sm font-medium">{t('tab_script')}</TabsTrigger>
            </TabsList>
          </div>

          <TabsContent value="video" className="mt-0 outline-none">
            <div
              className={`relative border-2 border-dashed rounded-3xl transition-all duration-300 ease-out ${
                dragOver ? "border-primary bg-primary/5 scale-[1.02] shadow-lg" : "border-border/60 bg-secondary/20 hover:border-primary/50 hover:bg-secondary/40 shadow-sm"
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
                accept="video/mp4,video/quicktime,video/webm,audio/mp4,audio/wav,audio/mpeg,application/pdf"
                onChange={(e) => handleVideoFile(e.target.files?.[0])}
              />

              {loading === "transcribing" ? (
                /* Transcribing state */
                <div className="flex flex-col items-center justify-center py-16 px-6">
                  <TranscribeProgress progress={uploadProgress} />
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
                      {videoFile?.name || t('video_uploaded')}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 text-xs text-muted-foreground">
                    {videoData.duration_seconds && <span>{fmtDur(videoData.duration_seconds)}</span>}
                    {videoData.frame_count > 0 && <span>{videoData.frame_count} {t('frames')}</span>}
                    {videoData.transcript && <span>{t('transcript_ok')}</span>}
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={removeVideo}
                    className="mt-3 text-xs text-muted-foreground hover:text-destructive transition-colors h-8"
                  >
                    <X size={12} className="mr-1" /> {t('remove')}
                  </Button>
                </div>
              ) : videoFile ? (
                /* Failed or Retry state */
                <div className="flex flex-col items-center justify-center py-10 px-6 text-center">
                  <div className="w-14 h-14 rounded-full bg-destructive/10 border border-destructive/30 flex items-center justify-center mb-3">
                    <AlertTriangle size={24} className="text-destructive" />
                  </div>
                  <div className="flex items-center gap-2 mb-1">
                    <FileVideo size={14} className="text-destructive" />
                    <span className="text-sm font-semibold text-foreground truncate max-w-[280px]">
                      {videoFile.name}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground mt-1 max-w-[300px]">
                    {lang === "id" ? "Gagal memproses file. Silakan coba lagi." : "Failed to process file. Please try again."}
                  </p>
                  <div className="flex items-center gap-3 mt-4">
                    <Button variant="ghost" size="sm" onClick={removeVideo} className="h-8 text-xs hover:text-destructive">
                      {lang === "id" ? "Batal" : "Cancel"}
                    </Button>
                    <Button size="sm" onClick={() => handleVideoFile(videoFile)} className="h-8 text-xs rounded-full">
                      {lang === "id" ? "Coba Lagi" : "Retry Upload"}
                    </Button>
                  </div>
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
                    {t('drop_title')}
                  </span>
                  <span className="text-xs text-muted-foreground/60 mt-1.5">
                    {t('drop_subtitle')}
                  </span>
                  
                  <div className="flex items-center gap-1.5 mt-5 text-[11px] font-medium text-muted-foreground/80 bg-secondary/40 border border-border/50 px-3 py-1.5 rounded-full">
                    <Lock size={12} />
                    <span>{lang === "id" ? "FIle otomatis dihapus setelah analisis." : "Secure. Files are automatically deleted after analysis."}</span>
                  </div>
                </button>
              )}
            </div>
          </TabsContent>

          <TabsContent value="script" className="mt-0 outline-none">
            {/* ─── Script textarea ────────────────────────────────────── */}
            <div className="rounded-3xl border-2 border-border/50 bg-card hover:border-border/80 focus-within:border-primary focus-within:ring-4 focus-within:ring-primary/10 transition-all shadow-sm">
              <Textarea
                placeholder={t('script_placeholder')}
                value={script}
                onChange={(e) => setScript(e.target.value)}
                className="w-full min-h-[250px] bg-transparent border-none focus-visible:ring-0 resize-y shadow-none text-base p-6 leading-relaxed placeholder:text-muted-foreground/50"
              />
              {script.length > 0 && (
                <div className="px-6 pb-4 border-t border-border/20 pt-3 mt-2">
                  <ScriptStats script={script} />
                </div>
              )}
            </div>
            
            <div className="mt-8 text-center">
              <div className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider mb-3">
                {t('try_example')}
              </div>
              <div className="flex flex-wrap justify-center gap-2">
                {EXAMPLE_SCRIPTS.map((ex, i) => (
                  <Button
                    key={i}
                    variant="secondary"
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
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 sticky bottom-0 md:bottom-4 z-50 bg-background/95 backdrop-blur-md p-3 md:p-4 rounded-xl md:rounded-2xl border border-border shadow-lg">
          {/* Left side: YouTube Connect */}
          <div className="flex items-center gap-2">
            {ytConnected && ytProfile ? (
              <Badge variant="outline" className="flex items-center gap-2 rounded-full px-3 py-1.5">
                <div className="relative shrink-0">
                  {ytProfile.thumbnail ? (
                    <img src={ytProfile.thumbnail} alt="" className="w-5 h-5 rounded-full object-cover shrink-0" />
                  ) : (
                    <img src="/icon/youtube.png" alt="YouTube" className="w-3.5 h-3.5 object-contain shrink-0" />
                  )}
                </div>
                <span className="text-xs font-medium text-muted-foreground max-w-[100px] truncate">
                  {ytProfile.title || "Connected"}
                </span>
              </Badge>
            ) : (
              <Button
                variant="secondary"
                size="sm"
                onClick={connectYouTube}
                className="font-bold"
              >
                <img src="/icon/youtube.png" alt="YouTube" className="w-4 h-4 mr-2 object-contain" />
                {t('connect_youtube')}
              </Button>
            )}
          </div>

          {/* Right side: Model + Analyze */}
          <div className="flex items-center gap-2">
            {/* shadcn Select for Model */}
            <Select value={aiModel} onValueChange={setAiModel}>
              <SelectTrigger className="w-fit min-w-[200px]">
                <SelectValue placeholder={t('model_placeholder')} />
              </SelectTrigger>
              <SelectContent>
                {models.map((m) => (
                  <SelectItem key={m.value} value={m.value} className="text-xs" disabled={!m.free}>
                    <span className="flex items-center gap-2">
                      {m.icon && (
                        <img
                          src={m.icon}
                          alt=""
                          className="w-4 h-4 object-contain shrink-0"
                        />
                      )}
                      <span>
                        {m.label}
                      </span>
                    </span>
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
                  {t('analyzing_btn')}
                </>
              ) : (
                t('analyze_btn')
              )}
            </Button>
          </div>
        </div>

        {/* Analyze Progress Component */}
        {loading === "analyzing" && (
          <div ref={analyzeProgressRef}>
            <AnalyzeProgress />
          </div>
        )}
        {/* Error banner */}
        {error && (
          <Alert variant="destructive" className="mt-4 border-destructive/50 bg-destructive/10">
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription className="text-sm">{error}</AlertDescription>
          </Alert>
        )}
        </div>
      </div>
    </section>
  );
}