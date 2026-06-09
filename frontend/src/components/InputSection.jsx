import React, { useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  FileText,
  FileVideo,
  FolderOpen,
  Youtube,
  Upload,
  X,
  Loader2,
  Sparkles,
  ChevronDown,
  ChevronRight,
  AlertTriangle,
  ExternalLink,
  Check,
  Lock,
} from "lucide-react";
import { ANALYZER } from "@/constants/testIds";
import { postFormData, postJson, getJson } from "@/lib/http";
import { EXAMPLE_SCRIPTS } from "@/lib/examples";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;

const Tab = ({ active, onClick, icon: Icon, label, note, accuracy, testId }) => (
  <button
    data-testid={testId}
    onClick={onClick}
    className={`group flex-1 min-w-[160px] text-left px-3.5 py-3 rounded-[8px] border transition-colors ${
      active
        ? "border-[#37352F] bg-white shadow-[0_1px_0_rgba(0,0,0,0.04)]"
        : "border-[#E9E9E7] bg-white hover:bg-[#FAFAF9]"
    }`}
  >
    <div className="flex items-center gap-2">
      <Icon size={15} className={active ? "text-[#37352F]" : "text-[#787774]"} />
      <span className={`text-[13px] font-semibold ${active ? "text-[#37352F]" : "text-[#37352F]"}`}>{label}</span>
    </div>
    <div className="mt-1 flex items-center justify-between">
      <span className="text-[11px] text-[#9B9A97]">{note}</span>
      <span
        className="text-[10px] px-1.5 py-0.5 rounded-[3px] font-medium"
        style={{ background: accuracy.bg, color: accuracy.text }}
      >
        {accuracy.label}
      </span>
    </div>
  </button>
);

const TABS = [
  {
    key: "script",
    label: "Paste script",
    icon: FileText,
    testId: ANALYZER.tabScript,
    note: "Quickest path",
    accuracy: { label: "Decent", bg: "#FADEC9", text: "#D9730D" },
  },
  {
    key: "video",
    label: "Upload video",
    icon: FileVideo,
    testId: ANALYZER.tabVideo,
    note: "Audio + visual energy",
    accuracy: { label: "Best", bg: "#DBEDDB", text: "#0F7B6C" },
  },
  {
    key: "project",
    label: "Editor file",
    icon: FolderOpen,
    testId: ANALYZER.tabProject,
    note: "Premiere/FCPX/DaVinci/EDL",
    accuracy: { label: "Pacing-only", bg: "#D3E5EF", text: "#2383E2" },
  },
  {
    key: "youtube",
    label: "Connect YouTube",
    icon: Youtube,
    testId: ANALYZER.tabYoutube,
    note: "Personalized to your channel",
    accuracy: { label: "Premium", bg: "#F7F7F5", text: "#37352F" },
  },
];

const TAB_GUIDANCE = {
  script:
    "Paste your full script or transcript. We'll analyze structure, hooks, pacing, and content risk. Best for ideation and pre-production.",
  video:
    "We auto-transcribe (Whisper) AND sample frames so visual energy informs the prediction. Best for late-stage videos right before upload.",
  project:
    "We parse cut points and shot lengths from your editor's XML/EDL export to assess pacing without watching the video. Best for editors checking rhythm.",
  youtube:
    "Connect your channel and we learn your top-performing patterns (title style, length, hook density), then predict THIS script against YOUR baseline. Best for serial creators.",
};

const Stat = ({ label, value, hint }) => (
  <div className="flex-1 min-w-[110px]">
    <div className="text-[10px] uppercase tracking-wider text-[#9B9A97]">{label}</div>
    <div className="mt-0.5 text-[16px] font-semibold text-[#37352F] tabular-nums">{value}</div>
    {hint && <div className="text-[11px] text-[#9B9A97]">{hint}</div>}
  </div>
);

function ScriptStats({ script }) {
  const { chars, words, durationSec, pace } = useMemo(() => {
    const trimmed = (script || "").trim();
    const chars = trimmed.length;
    const words = trimmed ? trimmed.split(/\s+/).filter(Boolean).length : 0;
    const wpm = 145; // talking-head average
    const durationSec = Math.round((words / wpm) * 60);
    let pace = "—";
    if (words > 0) {
      const wps = words / Math.max(1, durationSec);
      if (wps < 1.8) pace = "Conversational";
      else if (wps < 2.6) pace = "Standard";
      else pace = "Rapid";
    }
    return { chars, words, durationSec, pace };
  }, [script]);

  const dur = durationSec ? `${Math.floor(durationSec / 60)}m ${(durationSec % 60).toString().padStart(2, "0")}s` : "—";
  return (
    <div data-testid={ANALYZER.scriptStats} className="flex flex-wrap items-end gap-5 mt-3 px-3 py-2.5 bg-[#FAFAF9] border border-[#E9E9E7] rounded-[6px]">
      <Stat label="Characters" value={chars.toLocaleString()} />
      <Stat label="Words" value={words.toLocaleString()} />
      <Stat label="Est. duration" value={dur} hint="~145 wpm" />
      <Stat label="Pace" value={pace} />
    </div>
  );
}

// =============================================================================

export default function InputSection({
  onResult,
  user,
  onRequireLogin,
}) {
  const [tab, setTab] = useState("script");
  const [title, setTitle] = useState("");
  const [script, setScript] = useState("");
  const [context, setContext] = useState("");
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(null); // null | "transcribing" | "parsing" | "analyzing"

  // Video state
  const [videoFile, setVideoFile] = useState(null);
  const [videoData, setVideoData] = useState(null); // {transcript, duration_seconds, frames}
  const [transcriptOpen, setTranscriptOpen] = useState(false);
  const videoInputRef = useRef(null);
  const [dragOverVideo, setDragOverVideo] = useState(false);

  // Project file state
  const [projectFile, setProjectFile] = useState(null);
  const [timeline, setTimeline] = useState(null);
  const projectInputRef = useRef(null);
  const [dragOverProject, setDragOverProject] = useState(false);

  // YouTube state — managed via React Query for clean cache + no effect-state warnings
  const [ytInput, setYtInput] = useState("");
  const [useChannelProfile, setUseChannelProfile] = useState(true);
  const queryClient = useQueryClient();

  const { data: ytProfileData } = useQuery({
    queryKey: ["youtube-profile"],
    queryFn: async () => {
      try {
        const data = await getJson(`${BACKEND_URL}/api/youtube/profile`);
        return data?.connected ? data.profile : null;
      } catch {
        return null;
      }
    },
    enabled: !!user,
    retry: false,
    staleTime: 60_000,
  });

  const ytProfile = user ? ytProfileData || null : null;

  const reset = () => {
    setTitle("");
    setScript("");
    setContext("");
    setError(null);
    setLoading(null);
    setVideoFile(null);
    setVideoData(null);
    setProjectFile(null);
    setTimeline(null);
  };

  const loadExample = (i) => {
    const ex = EXAMPLE_SCRIPTS[i % EXAMPLE_SCRIPTS.length];
    setScript(ex.text);
    setContext(ex.context);
    if (!title) setTitle(ex.name);
  };

  // -----------------------------
  // Video handlers
  // -----------------------------
  const handleVideoFile = async (file) => {
    if (!file) return;
    setVideoFile(file);
    setVideoData(null);
    setError(null);
    setLoading("transcribing");
    try {
      const fd = new FormData();
      fd.append("file", file);
      const data = await postFormData(`${BACKEND_URL}/api/transcribe`, fd);
      setVideoData(data);
      setScript(data.transcript || "");
      if (!title) setTitle(file.name.replace(/\.[^/.]+$/, ""));
    } catch (e) {
      setError(e.message || "Transcription failed");
    } finally {
      setLoading(null);
    }
  };

  // -----------------------------
  // Project file handlers
  // -----------------------------
  const handleProjectFile = async (file) => {
    if (!file) return;
    setProjectFile(file);
    setTimeline(null);
    setError(null);
    setLoading("parsing");
    try {
      const fd = new FormData();
      fd.append("file", file);
      const data = await postFormData(`${BACKEND_URL}/api/parse_project`, fd);
      setTimeline(data);
      if (!title) setTitle(file.name.replace(/\.[^/.]+$/, ""));
    } catch (e) {
      setError(e.message || "Failed to parse project file");
    } finally {
      setLoading(null);
    }
  };

  // -----------------------------
  // YouTube handlers
  // -----------------------------
  const connectYouTube = async () => {
    if (!user) {
      onRequireLogin();
      return;
    }
    if (!ytInput.trim()) {
      setError("Enter a YouTube channel URL or @handle.");
      return;
    }
    setError(null);
    setLoading("connecting");
    try {
      const data = await postJson(`${BACKEND_URL}/api/youtube/connect`, {
        channel_url_or_handle: ytInput.trim(),
      });
      queryClient.setQueryData(["youtube-profile"], data.profile);
    } catch (e) {
      setError(e.message || "Could not connect YouTube channel.");
    } finally {
      setLoading(null);
    }
  };

  const disconnectYouTube = async () => {
    try {
      await postJson(`${BACKEND_URL}/api/youtube/disconnect`, {});
      queryClient.setQueryData(["youtube-profile"], null);
    } catch (e) {
      setError(e.message || "Disconnect failed.");
    }
  };

  // -----------------------------
  // Submit
  // -----------------------------
  const submit = async () => {
    setError(null);

    if (tab === "project") {
      if (!timeline) {
        setError("Upload an editor project file first.");
        return;
      }
      setLoading("analyzing");
      try {
        const result = await postJson(`${BACKEND_URL}/api/analyze_project`, {
          timeline,
          script: script.trim() || undefined,
          creator_context: context.trim() || undefined,
          use_channel_profile: !!(user && ytProfile && useChannelProfile),
        });
        onResult({
          analysis: result,
          title: title.trim() || projectFile?.name || "Untitled project",
          method: "project",
        });
      } catch (e) {
        setError(e.message || "Analysis failed");
      } finally {
        setLoading(null);
      }
      return;
    }

    if (tab === "youtube") {
      if (!user) {
        onRequireLogin();
        return;
      }
      if (!ytProfile) {
        setError("Connect a YouTube channel first.");
        return;
      }
      if (script.trim().length < 50) {
        setError("Paste your script (≥50 chars) so we can predict against your channel baseline.");
        return;
      }
      setLoading("analyzing");
      try {
        const result = await postJson(`${BACKEND_URL}/api/analyze`, {
          script: script.trim(),
          creator_context: context.trim() || undefined,
          use_channel_profile: true,
        });
        onResult({
          analysis: result,
          title: title.trim() || "Untitled (vs channel)",
          method: "youtube",
        });
      } catch (e) {
        setError(e.message || "Analysis failed");
      } finally {
        setLoading(null);
      }
      return;
    }

    // script + video tabs
    if (script.trim().length < 50) {
      setError("Script must be at least 50 characters.");
      return;
    }
    setLoading("analyzing");
    try {
      const useVisual = tab === "video" && videoData?.frames?.length;
      const endpoint = useVisual ? "/api/analyze_with_visual" : "/api/analyze";
      const body = {
        script: script.trim(),
        creator_context: context.trim() || undefined,
        video_length_seconds: videoData?.duration_seconds || undefined,
        use_channel_profile: !!(user && ytProfile && useChannelProfile),
        ...(useVisual ? { frames: videoData.frames } : {}),
      };
      const result = await postJson(`${BACKEND_URL}${endpoint}`, body);
      onResult({
        analysis: result,
        title: title.trim() || videoFile?.name || "Untitled analysis",
        method: tab,
      });
    } catch (e) {
      setError(e.message || "Analysis failed");
    } finally {
      setLoading(null);
    }
  };

  const canSubmit =
    !loading &&
    (
      (tab === "script" && script.trim().length >= 50) ||
      (tab === "video" && script.trim().length >= 50 && !!videoData) ||
      (tab === "project" && !!timeline) ||
      (tab === "youtube" && !!ytProfile && script.trim().length >= 50)
    );

  return (
    <section id="analyze" className="bg-white">
      <div className="max-w-[900px] mx-auto px-6 sm:px-10 py-14 sm:py-20">
        <div className="text-center mb-10">
          <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-[#F7F7F5] border border-[#E9E9E7] text-[12px] text-[#787774]">
            Analyze
          </div>
          <h2 className="text-3xl sm:text-4xl font-bold text-[#37352F] tracking-tight mt-3">
            Pick the path that fits where you are.
          </h2>
          <p className="text-[14px] text-[#787774] mt-2">
            Not sure which? <b className="text-[#37352F]">Upload video</b> is the most accurate — visual + audio together. <b className="text-[#37352F]">Paste script</b> is the fastest.
          </p>
        </div>

        {/* Tabs */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 mb-4">
          {TABS.map((t) => (
            <Tab
              key={t.key}
              testId={t.testId}
              active={tab === t.key}
              onClick={() => setTab(t.key)}
              icon={t.icon}
              label={t.label}
              note={t.note}
              accuracy={t.accuracy}
            />
          ))}
        </div>

        <div className="text-[12px] text-[#787774] mb-5 leading-relaxed">{TAB_GUIDANCE[tab]}</div>

        {/* Title */}
        <input
          data-testid={ANALYZER.titleInput}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Video title or working name…"
          className="w-full text-2xl sm:text-3xl font-bold text-[#37352F] placeholder-[#D4D4D2] bg-transparent border-0 outline-none mb-6"
        />

        {/* Method-specific body */}
        {tab === "script" && (
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-[12px] uppercase tracking-wider text-[#9B9A97]">Your script</label>
              <div className="flex items-center gap-1">
                {EXAMPLE_SCRIPTS.map((e, i) => (
                  <button
                    key={i}
                    data-testid={`${ANALYZER.loadExample}-${i}`}
                    onClick={() => loadExample(i)}
                    className="text-[11px] text-[#787774] hover:text-[#37352F] px-2 py-0.5 rounded-[4px] hover:bg-[#F7F7F5] border border-[#E9E9E7]"
                  >
                    {e.name}
                  </button>
                ))}
              </div>
            </div>
            <textarea
              data-testid={ANALYZER.scriptTextarea}
              value={script}
              onChange={(e) => setScript(e.target.value)}
              placeholder={`[HOOK 0:00] What if I told you...\n[INTRO 0:20] In this video you'll learn...\n[MAIN 0:45] First, ...\n[CTA 4:50] Subscribe...`}
              rows={14}
              className="w-full text-[15px] leading-relaxed text-[#37352F] placeholder-[#D4D4D2] bg-transparent border border-[#E9E9E7] rounded-[8px] px-4 py-3 resize-y focus:border-[#37352F] focus:outline-none"
            />
            <ScriptStats script={script} />
          </div>
        )}

        {tab === "video" && (
          <div>
            {!videoFile ? (
              <div
                data-testid={ANALYZER.videoDropzone}
                onDragOver={(e) => { e.preventDefault(); setDragOverVideo(true); }}
                onDragLeave={() => setDragOverVideo(false)}
                onDrop={(e) => { e.preventDefault(); setDragOverVideo(false); handleVideoFile(e.dataTransfer.files?.[0]); }}
                onClick={() => videoInputRef.current?.click()}
                className={`rounded-[8px] border border-dashed cursor-pointer transition-colors px-6 py-10 flex flex-col items-center justify-center text-center ${
                  dragOverVideo ? "border-[#2383E2] bg-[#F0F7FE]" : "border-[#E9E9E7] hover:bg-[#FAFAF9]"
                }`}
              >
                <div className="w-10 h-10 rounded-full bg-[#F7F7F5] flex items-center justify-center mb-3">
                  <Upload size={18} className="text-[#787774]" />
                </div>
                <div className="text-[14px] font-medium text-[#37352F]">Drop a video or audio file here</div>
                <div className="text-[12px] text-[#787774] mt-1">MP4, MOV, WebM, MP3, WAV · Max 25MB</div>
                <input
                  ref={videoInputRef}
                  data-testid={ANALYZER.videoFileInput}
                  type="file"
                  accept="video/mp4,video/quicktime,video/webm,audio/mpeg,audio/mp4,audio/wav,audio/x-wav,audio/webm,.mp4,.mov,.webm,.mp3,.wav,.m4a"
                  className="hidden"
                  onChange={(e) => handleVideoFile(e.target.files?.[0])}
                />
              </div>
            ) : (
              <div className="rounded-[8px] border border-[#E9E9E7] bg-white p-4 flex items-start gap-3">
                <div className="w-9 h-9 rounded-[6px] bg-[#F7F7F5] flex items-center justify-center shrink-0">
                  {loading === "transcribing" ? <Loader2 size={16} className="animate-spin text-[#787774]" /> : <FileVideo size={16} className="text-[#787774]" />}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-[14px] font-medium text-[#37352F] truncate">{videoFile.name}</div>
                  <div className="text-[12px] text-[#787774] mt-0.5">
                    {(videoFile.size / (1024 * 1024)).toFixed(1)} MB
                    {loading === "transcribing" && " · Transcribing & sampling frames…"}
                    {videoData?.duration_seconds && ` · ${Math.round(videoData.duration_seconds)}s duration`}
                    {videoData?.has_visual && ` · ${videoData.frames?.length || 0} frames sampled`}
                  </div>
                  {videoData?.transcript && (
                    <div className="mt-3">
                      <button
                        data-testid={ANALYZER.transcriptToggle}
                        onClick={() => setTranscriptOpen((v) => !v)}
                        className="flex items-center gap-1 text-[12px] text-[#787774] hover:text-[#37352F]"
                      >
                        {transcriptOpen ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
                        Transcript ({videoData.transcript.split("\n").length} segments)
                      </button>
                      {transcriptOpen && (
                        <pre data-testid={ANALYZER.transcriptPreview} className="mt-2 max-h-56 overflow-auto bg-[#FAFAF9] border border-[#E9E9E7] rounded-[6px] p-3 text-[12px] text-[#37352F] whitespace-pre-wrap font-mono">
                          {videoData.transcript}
                        </pre>
                      )}
                    </div>
                  )}
                </div>
                <button
                  data-testid={ANALYZER.removeVideoButton}
                  onClick={() => { setVideoFile(null); setVideoData(null); setScript(""); }}
                  className="text-[#787774] hover:text-[#37352F] p-1 rounded-[4px] hover:bg-[#F7F7F5]"
                  aria-label="Remove file"
                >
                  <X size={16} />
                </button>
              </div>
            )}

            {videoData && (
              <div className="mt-4">
                <label className="text-[12px] uppercase tracking-wider text-[#9B9A97]">Transcript (editable)</label>
                <textarea
                  data-testid={ANALYZER.scriptTextarea}
                  value={script}
                  onChange={(e) => setScript(e.target.value)}
                  rows={10}
                  className="mt-1 w-full text-[14px] leading-relaxed text-[#37352F] bg-transparent border border-[#E9E9E7] rounded-[8px] px-4 py-3 resize-y focus:border-[#37352F] focus:outline-none font-mono"
                />
                <ScriptStats script={script} />
              </div>
            )}
          </div>
        )}

        {tab === "project" && (
          <div>
            {!projectFile ? (
              <div
                data-testid={ANALYZER.projectDropzone}
                onDragOver={(e) => { e.preventDefault(); setDragOverProject(true); }}
                onDragLeave={() => setDragOverProject(false)}
                onDrop={(e) => { e.preventDefault(); setDragOverProject(false); handleProjectFile(e.dataTransfer.files?.[0]); }}
                onClick={() => projectInputRef.current?.click()}
                className={`rounded-[8px] border border-dashed cursor-pointer transition-colors px-6 py-10 flex flex-col items-center justify-center text-center ${
                  dragOverProject ? "border-[#2383E2] bg-[#F0F7FE]" : "border-[#E9E9E7] hover:bg-[#FAFAF9]"
                }`}
              >
                <div className="w-10 h-10 rounded-full bg-[#F7F7F5] flex items-center justify-center mb-3">
                  <FolderOpen size={18} className="text-[#787774]" />
                </div>
                <div className="text-[14px] font-medium text-[#37352F]">Drop your editor project file</div>
                <div className="text-[12px] text-[#787774] mt-1">.xml (Premiere/DaVinci/FCP), .fcpxml, or .edl · Max 10MB</div>
                <div className="text-[11px] text-[#9B9A97] mt-2 max-w-[420px] leading-relaxed">
                  In Premiere: File → Export → Final Cut Pro XML. In FCPX: File → Export XML. In DaVinci: File → Export → Final Cut Pro 7 XML.
                </div>
                <input
                  ref={projectInputRef}
                  data-testid={ANALYZER.projectFileInput}
                  type="file"
                  accept=".xml,.fcpxml,.edl"
                  className="hidden"
                  onChange={(e) => handleProjectFile(e.target.files?.[0])}
                />
              </div>
            ) : (
              <div className="rounded-[8px] border border-[#E9E9E7] bg-white p-4 flex items-start gap-3">
                <div className="w-9 h-9 rounded-[6px] bg-[#F7F7F5] flex items-center justify-center shrink-0">
                  {loading === "parsing" ? <Loader2 size={16} className="animate-spin text-[#787774]" /> : <FolderOpen size={16} className="text-[#787774]" />}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-[14px] font-medium text-[#37352F] truncate">{projectFile.name}</div>
                  {timeline && (
                    <div className="mt-2 grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <Stat label="Source" value={timeline.source} />
                      <Stat label="Duration" value={`${Math.round(timeline.total_duration_seconds || 0)}s`} />
                      <Stat label="Cuts" value={timeline.cut_count || 0} />
                      <Stat label="Avg shot" value={`${(timeline.avg_shot_length_seconds || 0).toFixed(2)}s`} />
                      <Stat label="Hook cuts (0-30s)" value={timeline.hook_density_first_30s_cuts || 0} />
                      <Stat label="Shot stddev" value={(timeline.shot_length_stddev || 0).toFixed(2)} />
                      <Stat label="Pacing changes" value={(timeline.pacing_changes || []).length} />
                      <Stat label="Median shot" value={`${(timeline.median_shot_length_seconds || 0).toFixed(2)}s`} />
                    </div>
                  )}
                </div>
                <button
                  data-testid={ANALYZER.removeProjectButton}
                  onClick={() => { setProjectFile(null); setTimeline(null); }}
                  className="text-[#787774] hover:text-[#37352F] p-1 rounded-[4px] hover:bg-[#F7F7F5]"
                  aria-label="Remove project"
                >
                  <X size={16} />
                </button>
              </div>
            )}

            <div className="mt-4">
              <label className="text-[12px] uppercase tracking-wider text-[#9B9A97]">Script (optional, improves analysis)</label>
              <textarea
                value={script}
                onChange={(e) => setScript(e.target.value)}
                placeholder="Paste the corresponding script if you have it. The AI will combine pacing data with script content."
                rows={6}
                className="mt-1 w-full text-[14px] leading-relaxed text-[#37352F] bg-transparent border border-[#E9E9E7] rounded-[8px] px-4 py-3 resize-y focus:border-[#37352F] focus:outline-none"
              />
            </div>
          </div>
        )}

        {tab === "youtube" && (
          <div>
            {!user ? (
              <div className="rounded-[8px] border border-[#E9E9E7] bg-[#FAFAF9] p-5 flex items-start gap-3">
                <Lock size={16} className="text-[#787774] mt-0.5" />
                <div className="flex-1">
                  <div className="text-[14px] font-medium text-[#37352F]">Sign in to connect your channel</div>
                  <div className="text-[13px] text-[#787774] mt-1 leading-relaxed">
                    We learn from your top-performing videos to personalize predictions for your channel specifically.
                  </div>
                  <button
                    onClick={onRequireLogin}
                    className="mt-3 inline-flex items-center gap-2 bg-[#37352F] text-white px-3 py-1.5 rounded-[6px] text-[13px] font-medium hover:bg-[#2F2D2A]"
                  >
                    <Sparkles size={13} />
                    Sign in with Google
                  </button>
                </div>
              </div>
            ) : !ytProfile ? (
              <div className="rounded-[8px] border border-[#E9E9E7] bg-white p-5">
                <div className="text-[14px] font-medium text-[#37352F] mb-1">Connect your YouTube channel</div>
                <div className="text-[12px] text-[#787774] mb-3">Paste your channel URL, @handle, or channel ID. We&apos;ll learn from your last 25 videos.</div>
                <div className="flex gap-2">
                  <input
                    data-testid={ANALYZER.youtubeInput}
                    value={ytInput}
                    onChange={(e) => setYtInput(e.target.value)}
                    placeholder="@mkbhd or https://youtube.com/@mkbhd"
                    className="flex-1 text-[14px] text-[#37352F] bg-transparent border border-[#E9E9E7] rounded-[6px] px-3 py-2 focus:border-[#37352F] focus:outline-none"
                  />
                  <button
                    data-testid={ANALYZER.youtubeConnectButton}
                    onClick={connectYouTube}
                    disabled={loading === "connecting"}
                    className="inline-flex items-center gap-1.5 bg-[#37352F] text-white px-3 py-2 rounded-[6px] text-[13px] font-medium hover:bg-[#2F2D2A] disabled:opacity-60"
                  >
                    {loading === "connecting" ? <Loader2 size={13} className="animate-spin" /> : <Youtube size={13} />}
                    Connect
                  </button>
                </div>
                <div className="mt-3 text-[11px] text-[#9B9A97] leading-relaxed">
                  Note: deep analytics (true audience retention, CTR) require Google&apos;s YouTube Analytics API approval (multi-week review).
                  For now we learn from public signals: titles, descriptions, durations, views, likes, comments. Add <code className="bg-[#F7F7F5] px-1 rounded-[2px]">YOUTUBE_API_KEY</code> in backend .env to enable.
                </div>
              </div>
            ) : (
              <div className="rounded-[8px] border border-[#E9E9E7] bg-white p-5">
                <div className="flex items-start gap-3">
                  {ytProfile.thumbnail && <img src={ytProfile.thumbnail} alt="" className="w-12 h-12 rounded-full" />}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <div className="text-[15px] font-semibold text-[#37352F]">{ytProfile.title}</div>
                      <span className="inline-flex items-center gap-1 text-[11px] text-[#0F7B6C] bg-[#DBEDDB] px-1.5 py-0.5 rounded-[3px]">
                        <Check size={10} /> Connected
                      </span>
                    </div>
                    <div className="text-[12px] text-[#787774] mt-0.5">
                      {ytProfile.subscriber_count?.toLocaleString()} subs · {ytProfile.video_count?.toLocaleString()} videos
                    </div>
                    <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <Stat label="Avg views" value={Math.round(ytProfile.avg_views_per_video || 0).toLocaleString()} />
                      <Stat label="Avg length" value={`${Math.round((ytProfile.avg_duration_seconds || 0) / 60)}m`} />
                      <Stat label="Top vids length" value={`${Math.round((ytProfile.top_video_avg_duration_seconds || 0) / 60)}m`} />
                      <Stat label="Engagement" value={`${((ytProfile.avg_engagement_rate || 0) * 100).toFixed(2)}%`} />
                    </div>
                    {ytProfile.top_title_keywords?.length > 0 && (
                      <div className="mt-3 text-[12px] text-[#787774]">
                        Top-performing title keywords:{" "}
                        {ytProfile.top_title_keywords.slice(0, 8).map((w) => (
                          <span key={w} className="inline-block bg-[#F7F7F5] px-1.5 py-0.5 mr-1 rounded-[3px] text-[#37352F]">{w}</span>
                        ))}
                      </div>
                    )}
                  </div>
                  <button
                    data-testid={ANALYZER.youtubeDisconnectButton}
                    onClick={disconnectYouTube}
                    className="text-[12px] text-[#787774] hover:text-[#E03E3E] px-2 py-1 rounded-[4px] hover:bg-[#F7F7F5]"
                  >
                    Disconnect
                  </button>
                </div>

                <div className="mt-4 pt-4 border-t border-[#F3F3F1]">
                  <label className="text-[12px] uppercase tracking-wider text-[#9B9A97]">Script to analyze against your channel</label>
                  <textarea
                    value={script}
                    onChange={(e) => setScript(e.target.value)}
                    placeholder="Paste your upcoming script. We'll compare it to your top-performing videos."
                    rows={10}
                    className="mt-1 w-full text-[14px] leading-relaxed text-[#37352F] bg-transparent border border-[#E9E9E7] rounded-[8px] px-4 py-3 resize-y focus:border-[#37352F] focus:outline-none"
                  />
                  <ScriptStats script={script} />
                </div>
              </div>
            )}
          </div>
        )}

        {/* Context (shared, except when project-only without script) */}
        <div className="mt-5">
          <label className="text-[12px] uppercase tracking-wider text-[#9B9A97]">
            Creator context (optional)
          </label>
          <textarea
            data-testid={ANALYZER.contextInput}
            value={context}
            onChange={(e) => setContext(e.target.value)}
            placeholder="e.g., Tech tutorial channel, 18-35 audience, fast-cut storytelling style."
            rows={2}
            className="mt-1 w-full text-[14px] leading-relaxed text-[#37352F] bg-transparent border border-[#E9E9E7] rounded-[8px] px-4 py-2.5 resize-none focus:border-[#37352F] focus:outline-none"
          />
        </div>

        {/* Use channel baseline toggle (only relevant on script/video/project when YT connected) */}
        {user && ytProfile && tab !== "youtube" && (
          <label className="mt-3 flex items-center gap-2 text-[13px] text-[#787774] cursor-pointer">
            <input
              data-testid={ANALYZER.useChannelToggle}
              type="checkbox"
              checked={useChannelProfile}
              onChange={(e) => setUseChannelProfile(e.target.checked)}
              className="rounded border-[#E9E9E7]"
            />
            Compare against my YouTube baseline ({ytProfile.title})
          </label>
        )}

        {/* Errors */}
        {error && (
          <div data-testid={ANALYZER.errorAlert} className="mt-4 rounded-[8px] border border-[#FBE4E4] bg-[#FBE4E4]/40 px-4 py-3 text-[13px] text-[#A8201F] flex items-start gap-2">
            <AlertTriangle size={14} className="mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Loading */}
        {loading && loading !== "connecting" && (
          <div data-testid={ANALYZER.loadingState} className="mt-4 rounded-[8px] border border-[#E9E9E7] bg-[#FAFAF9] px-4 py-3 flex items-center gap-3 text-[13px] text-[#37352F]">
            <Loader2 size={14} className="animate-spin text-[#787774]" />
            <span>
              {loading === "transcribing" && "Transcribing audio and sampling frames…"}
              {loading === "parsing" && "Parsing editor timeline…"}
              {loading === "analyzing" && "Simulating viewer behavior across the timeline (≈30s)…"}
            </span>
          </div>
        )}

        {/* Submit row */}
        <div className="mt-6 flex items-center justify-between border-t border-[#E9E9E7] pt-4">
          <button
            data-testid={ANALYZER.resetButton}
            onClick={reset}
            className="px-3 py-1.5 text-[13px] text-[#787774] hover:text-[#37352F] rounded-[6px] hover:bg-[#F7F7F5]"
          >
            Reset
          </button>
          <button
            data-testid={ANALYZER.submitButton}
            disabled={!canSubmit}
            onClick={submit}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-[6px] text-[14px] font-semibold transition-colors ${
              canSubmit ? "bg-[#37352F] text-white hover:bg-[#2F2D2A]" : "bg-[#E9E9E7] text-[#9B9A97] cursor-not-allowed"
            }`}
          >
            {loading === "analyzing" ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
            Predict retention risk
          </button>
        </div>
      </div>
    </section>
  );
}
