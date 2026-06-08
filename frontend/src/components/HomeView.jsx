import React from "react";
import { Sparkles, FileText, Clock, ArrowRight, TrendingUp, BarChart3 } from "lucide-react";

const EmptyCard = ({ icon: Icon, title, body }) => (
  <div className="bg-white border border-[#E9E9E7] rounded-[8px] p-5">
    <div className="w-9 h-9 rounded-[8px] bg-[#F7F7F5] flex items-center justify-center mb-3">
      <Icon size={16} className="text-[#787774]" />
    </div>
    <div className="text-[14px] font-medium text-[#37352F]">{title}</div>
    <div className="text-[13px] text-[#787774] mt-1 leading-relaxed">{body}</div>
  </div>
);

export default function Home({ onNewAnalysis, history = [], onOpenAnalysis }) {
  return (
    <div className="fade-up">
      <div className="flex items-center gap-2 text-[12px] text-[#9B9A97] mb-2">
        <Sparkles size={12} />
        <span>PreViewers · Pre-upload retention predictor</span>
      </div>
      <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-[#37352F]">
        Good idea? Find out before you upload.
      </h1>
      <p className="mt-3 text-[15px] text-[#787774] max-w-[640px] leading-relaxed">
        Paste a script or upload a video and a virtual YouTube audience will tell you exactly
        where they would tune out. Get retention curves, flagged timestamps, and fixes in under 60 seconds.
      </p>

      <button
        onClick={onNewAnalysis}
        data-testid="home-cta-new-analysis"
        className="mt-6 inline-flex items-center gap-2 bg-[#37352F] text-white px-4 py-2 rounded-[6px] text-[14px] font-medium hover:bg-[#2F2D2A] transition-colors"
      >
        <Sparkles size={14} />
        Start a new analysis
        <ArrowRight size={14} />
      </button>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mt-12">
        <EmptyCard icon={FileText} title="Script-first analysis" body="Paste any script (≥ 50 chars). Claude reads it like a real viewer would — hook, pacing, dead zones, CTAs." />
        <EmptyCard icon={TrendingUp} title="Retention curve" body="See where viewers drop off, second by second. Drops over 8% are flagged automatically." />
        <EmptyCard icon={BarChart3} title="Visual + audio" body="Upload a video and we sample frames + transcribe audio, so visual energy informs the prediction." />
      </div>

      {history.length > 0 && (
        <div className="mt-12">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-[18px] font-semibold text-[#37352F]">Recent analyses</h2>
            <span className="text-[12px] text-[#787774]"><Clock size={12} className="inline -mt-0.5 mr-1" />Session only</span>
          </div>
          <div className="border border-[#E9E9E7] rounded-[8px] overflow-hidden">
            {history.slice(0, 6).map((h, i) => (
              <button
                key={h.id}
                data-testid={`home-history-item-${i}`}
                onClick={() => onOpenAnalysis(h)}
                className="w-full text-left flex items-center gap-3 px-4 py-3 border-b border-[#F3F3F1] last:border-b-0 hover:bg-[#FAFAF9] transition-colors"
              >
                <FileText size={14} className="text-[#787774] shrink-0" />
                <div className="flex-1 min-w-0">
                  <div className="text-[14px] text-[#37352F] truncate">{h.title}</div>
                  <div className="text-[12px] text-[#787774]">Score {Math.round(h.analysis.overall_score ?? 0)}/100 · {new Date(h.createdAt).toLocaleString()}</div>
                </div>
                <ArrowRight size={14} className="text-[#9B9A97]" />
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
