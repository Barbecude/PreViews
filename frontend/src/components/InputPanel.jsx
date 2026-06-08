import React, { useRef, useState } from "react";
import { Upload, FileText, FileVideo, X, Sparkles, ChevronDown, ChevronRight, Loader2 } from "lucide-react";
import { ANALYZER } from "@/constants/testIds";

const TabButton = ({ active, onClick, icon: Icon, children, testId }) => (
  <button
    data-testid={testId}
    onClick={onClick}
    className={`flex items-center gap-1.5 px-2.5 py-1 rounded-[6px] text-[13px] transition-colors ${
      active
        ? "bg-[#E9E9E7] text-[#37352F]"
        : "text-[#787774] hover:bg-[#EBEBEC] hover:text-[#37352F]"
    }`}
  >
    <Icon size={14} strokeWidth={1.8} />
    <span>{children}</span>
  </button>
);

export default function InputPanel({ onAnalyze, isLoading, loadingStep, error, onReset }) {
  const [mode, setMode] = useState("script"); // script | video
  const [title, setTitle] = useState("");
  const [script, setScript] = useState("");
  const [context, setContext] = useState("");
  const [transcriptOpen, setTranscriptOpen] = useState(false);
  const [videoFile, setVideoFile] = useState(null);
  const [transcribing, setTranscribing] = useState(false);
  const [transcribed, setTranscribed] = useState(null); // { transcript, duration, frames, has_visual }
  const [transcribeError, setTranscribeError] = useState(null);
  const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef(null);

  const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;

  const handleFile = async (file) => {
    if (!file) return;
    setVideoFile(file);
    setTranscribeError(null);
    setTranscribed(null);
    setTranscribing(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const resp = await fetch(`${BACKEND_URL}/api/transcribe`, { method: "POST", body: fd });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.detail || "Transcription failed");
      setTranscribed(data);
      setScript(data.transcript || "");
      if (!title) {
        const name = file.name.replace(/\.[^/.]+$/, "");
        setTitle(name);
      }
    } catch (e) {
      setTranscribeError(e.message || String(e));
    } finally {
      setTranscribing(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragOver(false);
    const f = e.dataTransfer.files?.[0];
    if (f) handleFile(f);
  };

  const submit = () => {
    onAnalyze({
      script: script.trim(),
      creator_context: context.trim() || undefined,
      video_length_seconds: transcribed?.duration_seconds || undefined,
      frames: transcribed?.frames || undefined,
      title: title.trim() || (mode === "video" ? "Untitled video" : "Untitled script"),
    });
  };

  const canSubmit = !isLoading && !transcribing && script.trim().length >= 50;

  return (
    <div className="w-full">
      {/* Page title (Notion doc style) */}
      <input
        data-testid={ANALYZER.titleInput}
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="Untitled"
        className="notion-input w-full text-4xl sm:text-5xl font-bold text-[#37352F] placeholder-[#D4D4D2] bg-transparent border-0 mb-1"
      />
      <div className="flex items-center gap-2 text-[12px] text-[#9B9A97] mb-6">
        <Sparkles size={12} />
        <span>Drafted with PreViewers AI · Powered by Claude Sonnet 4.5</span>
      </div>

      {/* Mode tabs */}
      <div className="inline-flex items-center gap-1 p-1 rounded-[8px] bg-[#F7F7F5] border border-[#E9E9E7] mb-5">
        <TabButton testId={ANALYZER.modeScript} active={mode === "script"} onClick={() => setMode("script")} icon={FileText}>
          Paste script
        </TabButton>
        <TabButton testId={ANALYZER.modeVideo} active={mode === "video"} onClick={() => setMode("video")} icon={FileVideo}>
          Upload video
        </TabButton>
      </div>

      {/* Video uploader */}
      {mode === "video" && (
        <div className="mb-5">
          {!videoFile ? (
            <div
              data-testid={ANALYZER.videoDropzone}
              onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`rounded-[8px] border border-dashed cursor-pointer transition-colors px-6 py-10 flex flex-col items-center justify-center text-center ${
                dragOver ? "border-[#2383E2] bg-[#F0F7FE]" : "border-[#E9E9E7] hover:bg-[#FAFAF9]"
              }`}
            >
              <div className="w-10 h-10 rounded-full bg-[#F7F7F5] flex items-center justify-center mb-3">
                <Upload size={18} className="text-[#787774]" />
              </div>
              <div className="text-[14px] font-medium text-[#37352F]">Drop a video or audio file here</div>
              <div className="text-[12px] text-[#787774] mt-1">MP4, MOV, WebM, MP3, WAV · Max 25MB</div>
              <input
                ref={fileInputRef}
                data-testid={ANALYZER.videoFileInput}
                type="file"
                accept="video/mp4,video/quicktime,video/webm,audio/mpeg,audio/mp4,audio/wav,audio/x-wav,audio/webm,.mp4,.mov,.webm,.mp3,.wav,.m4a"
                className="hidden"
                onChange={(e) => handleFile(e.target.files?.[0])}
              />
            </div>
          ) : (
            <div className="rounded-[8px] border border-[#E9E9E7] bg-white p-4 flex items-start gap-3">
              <div className="w-9 h-9 rounded-[6px] bg-[#F7F7F5] flex items-center justify-center shrink-0">
                {transcribing ? (
                  <Loader2 size={16} className="animate-spin text-[#787774]" />
                ) : (
                  <FileVideo size={16} className="text-[#787774]" />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-[14px] font-medium text-[#37352F] truncate">{videoFile.name}</div>
                <div className="text-[12px] text-[#787774] mt-0.5">
                  {(videoFile.size / (1024 * 1024)).toFixed(1)} MB
                  {transcribing && " · Transcribing..."}
                  {transcribed?.duration_seconds && ` · ${Math.round(transcribed.duration_seconds)}s duration`}
                  {transcribed?.has_visual && ` · ${transcribed.frames?.length || 0} frames sampled`}
                </div>
                {transcribeError && (
                  <div className="text-[12px] text-[#E03E3E] mt-1">{transcribeError}</div>
                )}
                {transcribed?.transcript && (
                  <div className="mt-3">
                    <button
                      data-testid={ANALYZER.transcriptToggle}
                      onClick={() => setTranscriptOpen((v) => !v)}
                      className="flex items-center gap-1 text-[12px] text-[#787774] hover:text-[#37352F]"
                    >
                      {transcriptOpen ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
                      Preview transcript ({transcribed.transcript.split("\n").length} segments)
                    </button>
                    {transcriptOpen && (
                      <pre
                        data-testid={ANALYZER.transcriptPreview}
                        className="mt-2 max-h-56 overflow-auto thin-scroll bg-[#FAFAF9] border border-[#E9E9E7] rounded-[6px] p-3 text-[12px] text-[#37352F] whitespace-pre-wrap font-mono"
                      >
                        {transcribed.transcript}
                      </pre>
                    )}
                  </div>
                )}
              </div>
              <button
                data-testid={ANALYZER.removeVideoButton}
                onClick={() => {
                  setVideoFile(null);
                  setTranscribed(null);
                  setTranscribeError(null);
                  setScript("");
                }}
                className="text-[#787774] hover:text-[#37352F] p-1 rounded-[4px] hover:bg-[#F7F7F5]"
                aria-label="Remove file"
              >
                <X size={16} />
              </button>
            </div>
          )}
        </div>
      )}

      {/* Script body */}
      <textarea
        data-testid={ANALYZER.scriptTextarea}
        value={script}
        onChange={(e) => setScript(e.target.value)}
        placeholder={
          mode === "video"
            ? "Transcript will appear here after upload. You can also edit it."
            : "Paste your full video script or transcript here. Minimum 50 characters.\n\nTip: Include speaker cues like [INTRO], [HOOK], [B-ROLL]. The richer the script, the sharper the prediction."
        }
        rows={12}
        className="notion-input w-full text-[15px] leading-relaxed text-[#37352F] placeholder-[#D4D4D2] bg-transparent border-0 resize-none min-h-[40vh]"
      />

      {/* Creator context */}
      <div className="mt-4 border-t border-[#E9E9E7] pt-4">
        <label className="block text-[12px] uppercase tracking-wider text-[#9B9A97] mb-1">
          Creator context (optional)
        </label>
        <textarea
          data-testid={ANALYZER.contextTextarea}
          value={context}
          onChange={(e) => setContext(e.target.value)}
          placeholder="e.g., Tech tutorial channel, 18-35 audience, fast-cut storytelling style."
          rows={2}
          className="notion-input w-full text-[14px] leading-relaxed text-[#37352F] placeholder-[#D4D4D2] bg-transparent border-0 resize-none"
        />
      </div>

      {/* Errors */}
      {error && (
        <div
          data-testid={ANALYZER.errorAlert}
          className="mt-4 rounded-[8px] border border-[#FBE4E4] bg-[#FBE4E4]/40 px-4 py-3 text-[13px] text-[#A8201F]"
        >
          {error}
        </div>
      )}

      {/* Loading */}
      {isLoading && (
        <div
          data-testid={ANALYZER.loadingState}
          className="mt-4 rounded-[8px] border border-[#E9E9E7] bg-[#FAFAF9] px-4 py-3 flex items-center gap-3 text-[13px] text-[#37352F]"
        >
          <Loader2 size={14} className="animate-spin text-[#787774]" />
          <span>
            {loadingStep === "transcribing" && "Transcribing audio..."}
            {loadingStep === "analyzing" && "Simulating viewer behavior across the timeline..."}
            {!loadingStep && "Working..."}
          </span>
        </div>
      )}

      {/* Submit row */}
      <div className="mt-6 flex items-center justify-between border-t border-[#E9E9E7] pt-4">
        <div className="text-[12px] text-[#9B9A97]">
          {script.trim().length} chars · {script.trim().split(/\s+/).filter(Boolean).length} words
        </div>
        <div className="flex items-center gap-2">
          {onReset && (
            <button
              data-testid={ANALYZER.resetButton}
              onClick={onReset}
              className="px-3 py-1.5 text-[13px] text-[#787774] hover:text-[#37352F] rounded-[6px] hover:bg-[#F7F7F5]"
            >
              Reset
            </button>
          )}
          <button
            data-testid={ANALYZER.submitButton}
            disabled={!canSubmit}
            onClick={submit}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-[6px] text-[14px] font-medium transition-colors ${
              canSubmit
                ? "bg-[#37352F] text-white hover:bg-[#2F2D2A]"
                : "bg-[#E9E9E7] text-[#9B9A97] cursor-not-allowed"
            }`}
          >
            {isLoading ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
            Predict retention
          </button>
        </div>
      </div>
    </div>
  );
}
