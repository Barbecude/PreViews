import React from "react";
import { RESULTS } from "@/constants/testIds";

const fmt = (s) => {
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return `${m}:${sec.toString().padStart(2, "0")}`;
};

const ScoreBar = ({ score }) => {
  const tone =
    score >= 75 ? "#0F7B6C" : score >= 50 ? "#D9730D" : "#E03E3E";
  return (
    <div className="flex items-center gap-2 min-w-[120px]">
      <div className="flex-1 h-1.5 rounded-full bg-[#F3F3F1] overflow-hidden">
        <div className="h-full rounded-full" style={{ width: `${score}%`, background: tone }} />
      </div>
      <span className="text-[12px] text-[#37352F] tabular-nums w-8 text-right">{score}</span>
    </div>
  );
};

export default function SectionScores({ sections = [] }) {
  if (!sections.length) return null;
  return (
    <div className="bg-white border border-[#E9E9E7] rounded-[8px] p-5">
      <h3 className="text-[15px] font-semibold text-[#37352F] mb-3">Section breakdown</h3>
      <div className="overflow-x-auto">
        <table data-testid={RESULTS.sectionsTable} className="w-full text-left text-[14px]">
          <thead>
            <tr className="text-[12px] uppercase tracking-wider text-[#9B9A97]">
              <th className="font-medium py-2 pr-2 border-b border-[#E9E9E7]">Section</th>
              <th className="font-medium py-2 pr-2 border-b border-[#E9E9E7]">Range</th>
              <th className="font-medium py-2 pr-2 border-b border-[#E9E9E7]">Score</th>
              <th className="font-medium py-2 border-b border-[#E9E9E7]">Notes</th>
            </tr>
          </thead>
          <tbody>
            {sections.map((s, i) => (
              <tr key={i} className="border-b border-[#F3F3F1] hover:bg-[#FAFAF9] transition-colors">
                <td className="py-2.5 pr-2 text-[#37352F] font-medium">{s.name}</td>
                <td className="py-2.5 pr-2 text-[#787774] font-mono text-[12px]">
                  {fmt(s.start_seconds || 0)} – {fmt(s.end_seconds || 0)}
                </td>
                <td className="py-2.5 pr-2">
                  <ScoreBar score={Math.round(s.score ?? 0)} />
                </td>
                <td className="py-2.5 text-[#787774] text-[13px]">{s.notes}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
