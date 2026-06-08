import React from "react";
import { RESULTS } from "@/constants/testIds";

const fmtDuration = (s) => {
  if (!s && s !== 0) return "—";
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  if (m === 0) return `${sec}s`;
  return `${m}m ${sec.toString().padStart(2, "0")}s`;
};

const ScoreBadge = ({ score }) => {
  const tone =
    score >= 75
      ? "text-[#0F7B6C] bg-[#DBEDDB]"
      : score >= 50
      ? "text-[#D9730D] bg-[#FADEC9]"
      : "text-[#E03E3E] bg-[#FBE4E4]";
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-[4px] text-[11px] font-medium ${tone}`}>
      {score >= 75 ? "Strong" : score >= 50 ? "Average" : "At risk"}
    </span>
  );
};

const Stat = ({ label, value, suffix, testId, accent }) => (
  <div data-testid={testId} className="flex-1 min-w-[160px] bg-white border border-[#E9E9E7] rounded-[8px] p-5">
    <div className="text-[12px] uppercase tracking-wider text-[#9B9A97]">{label}</div>
    <div className="mt-2 flex items-baseline gap-1">
      <span className={`text-3xl font-semibold ${accent || "text-[#37352F]"}`}>{value}</span>
      {suffix && <span className="text-[14px] text-[#787774]">{suffix}</span>}
    </div>
  </div>
);

export default function ScoreSummary({ analysis }) {
  const score = Math.round(analysis.overall_score ?? 0);
  return (
    <div className="space-y-4">
      <div className="flex items-baseline justify-between">
        <h2 className="text-[18px] font-semibold text-[#37352F]">Retention forecast</h2>
        <ScoreBadge score={score} />
      </div>

      <div className="flex flex-wrap gap-3">
        <Stat
          testId={RESULTS.overallScore}
          label="Overall score"
          value={score}
          suffix="/ 100"
        />
        <Stat
          testId={RESULTS.first30s}
          label="First 30s retention"
          value={Math.round(analysis.first_30s_retention_percent ?? 0)}
          suffix="%"
        />
        <Stat
          testId={RESULTS.avgDuration}
          label="Avg view duration"
          value={fmtDuration(analysis.estimated_avg_view_duration_seconds)}
        />
        <Stat
          testId="results-est-length"
          label="Estimated length"
          value={fmtDuration(analysis.estimated_video_length_seconds)}
        />
      </div>

      {analysis.summary_paragraph && (
        <div
          data-testid={RESULTS.summary}
          className="bg-[#FAFAF9] border-l-2 border-[#37352F] rounded-r-[6px] px-4 py-3 text-[14px] leading-relaxed text-[#37352F]"
        >
          {analysis.summary_paragraph}
        </div>
      )}
    </div>
  );
}
