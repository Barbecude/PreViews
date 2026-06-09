import React from "react";
import { RESULTS } from "@/constants/testIds";

const tone = (score, inverted = false) => {
  // inverted=true means LOWER is BETTER (e.g., boredom_score)
  const v = inverted ? 100 - score : score;
  if (v >= 70) return { color: "#0F7B6C", bg: "#DBEDDB", label: inverted ? "Low" : "Strong" };
  if (v >= 40) return { color: "#D9730D", bg: "#FADEC9", label: "Average" };
  return { color: "#E03E3E", bg: "#FBE4E4", label: inverted ? "High" : "Weak" };
};

const Card = ({ label, value, inverted, hint, testId }) => {
  const v = Math.round(value ?? 0);
  const t = tone(v, inverted);
  return (
    <div data-testid={testId} className="flex-1 min-w-[150px] bg-white border border-[#E9E9E7] rounded-[8px] p-4">
      <div className="flex items-center justify-between">
        <div className="text-[11px] uppercase tracking-wider text-[#9B9A97]">{label}</div>
        <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-[3px]" style={{ color: t.color, background: t.bg }}>
          {t.label}
        </span>
      </div>
      <div className="mt-2 flex items-baseline gap-1">
        <span className="text-2xl font-semibold text-[#37352F]">{v}</span>
        <span className="text-[13px] text-[#787774]">/ 100</span>
      </div>
      <div className="mt-2 h-1.5 rounded-full bg-[#F3F3F1] overflow-hidden">
        <div className="h-full rounded-full" style={{ width: `${v}%`, background: t.color }} />
      </div>
      {hint && <div className="mt-1.5 text-[11px] text-[#9B9A97]">{hint}</div>}
    </div>
  );
};

const fmt = (s) => {
  if (!s && s !== 0) return "—";
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  if (m === 0) return `${sec}s`;
  return `${m}m ${sec.toString().padStart(2, "0")}s`;
};

export default function SubScores({ analysis }) {
  return (
    <div className="space-y-4">
      <div data-testid={RESULTS.subScores} className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Card testId={RESULTS.hookScore} label="Hook" value={analysis.hook_score} hint="Power of the first 15s" />
        <Card testId={RESULTS.pacingScore} label="Pacing" value={analysis.pacing_score} hint="Energy & cuts" />
        <Card testId={RESULTS.curiosityScore} label="Curiosity" value={analysis.curiosity_score} hint="Open loops & payoffs" />
        <Card testId={RESULTS.boredomScore} label="Boredom" value={analysis.boredom_score} inverted hint="Lower is better" />
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div data-testid={RESULTS.overallScore} className="bg-white border border-[#E9E9E7] rounded-[8px] p-4">
          <div className="text-[11px] uppercase tracking-wider text-[#9B9A97]">Overall</div>
          <div className="mt-2 text-2xl font-semibold text-[#37352F]">{Math.round(analysis.overall_score ?? 0)}</div>
          <div className="text-[12px] text-[#787774]">/ 100</div>
        </div>
        <div data-testid={RESULTS.first30s} className="bg-white border border-[#E9E9E7] rounded-[8px] p-4">
          <div className="text-[11px] uppercase tracking-wider text-[#9B9A97]">First 30s</div>
          <div className="mt-2 text-2xl font-semibold text-[#37352F]">{Math.round(analysis.first_30s_retention_percent ?? 0)}%</div>
          <div className="text-[12px] text-[#787774]">retention</div>
        </div>
        <div data-testid={RESULTS.avgDuration} className="bg-white border border-[#E9E9E7] rounded-[8px] p-4">
          <div className="text-[11px] uppercase tracking-wider text-[#9B9A97]">Avg view</div>
          <div className="mt-2 text-2xl font-semibold text-[#37352F]">{fmt(analysis.estimated_avg_view_duration_seconds)}</div>
          <div className="text-[12px] text-[#787774]">est. duration</div>
        </div>
        <div className="bg-white border border-[#E9E9E7] rounded-[8px] p-4">
          <div className="text-[11px] uppercase tracking-wider text-[#9B9A97]">Length</div>
          <div className="mt-2 text-2xl font-semibold text-[#37352F]">{fmt(analysis.estimated_video_length_seconds)}</div>
          <div className="text-[12px] text-[#787774]">estimated</div>
        </div>
      </div>
    </div>
  );
}
