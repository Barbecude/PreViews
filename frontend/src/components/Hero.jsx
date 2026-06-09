import React from "react";
import { Sparkles, ArrowDown, Youtube, FileText, FileVideo, FolderOpen } from "lucide-react";
import { HERO } from "@/constants/testIds";

export default function Hero({ onPrimary }) {
  return (
    <section className="relative overflow-hidden">
      <div className="max-w-[1100px] mx-auto px-6 sm:px-10 pt-16 sm:pt-24 pb-12 sm:pb-20">
        <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-[#F7F7F5] border border-[#E9E9E7] text-[12px] text-[#787774] mb-6">
          <Sparkles size={12} className="text-[#37352F]" />
          Powered by Claude Sonnet 4.5 + Whisper + your editing rhythm
        </div>

        <h1 className="text-4xl sm:text-6xl font-bold tracking-tight text-[#37352F] leading-[1.05] max-w-[820px]">
          Predict YouTube retention <span className="text-[#787774]">before</span> you upload.
        </h1>

        <p className="mt-5 text-[16px] sm:text-[18px] text-[#787774] leading-relaxed max-w-[680px]">
          Upload a script, a video, a project file, or connect your YouTube channel.
          Instantly see where viewers may leave — and exactly how to fix it.
          <br />
          <span className="text-[14px] text-[#9B9A97]">No guarantees, just sharp directional signal from a virtual audience.</span>
        </p>

        <div className="mt-7 flex flex-wrap items-center gap-3">
          <button
            data-testid={HERO.ctaPrimary}
            onClick={onPrimary}
            className="inline-flex items-center gap-2 bg-[#37352F] text-white px-5 py-2.5 rounded-[8px] text-[14px] font-semibold hover:bg-[#2F2D2A] transition-colors"
          >
            <Sparkles size={14} />
            Analyze my video
            <ArrowDown size={14} />
          </button>
          <span className="text-[13px] text-[#9B9A97]">Free — no account needed for your first analysis.</span>
        </div>

        <div className="mt-12 grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { icon: FileText, label: "Paste script", note: "Fastest" },
            { icon: FileVideo, label: "Upload video", note: "Most accurate (visual + audio)" },
            { icon: FolderOpen, label: "Editor file", note: "Pacing-aware" },
            { icon: Youtube, label: "Connect YouTube", note: "Personalized" },
          ].map((m, i) => (
            <div key={i} className="border border-[#E9E9E7] rounded-[8px] p-3 bg-white">
              <m.icon size={16} className="text-[#37352F]" />
              <div className="text-[13px] font-medium text-[#37352F] mt-2">{m.label}</div>
              <div className="text-[11px] text-[#9B9A97] mt-0.5">{m.note}</div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
