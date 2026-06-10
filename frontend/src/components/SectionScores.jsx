import React from "react";
import { RESULTS } from "@/constants/testIds";

const fmt = (s) => {
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return `${m}:${sec.toString().padStart(2, "0")}`;
};

const ScoreBar = ({ score }) => {
  const tone =
    score >= 75 ? "#4CAF50" : score >= 50 ? "#E09033" : "#FF0000";
  return (
    <div className="flex items-center gap-2 min-w-[120px]">
      <div className="flex-1 h-1.5 rounded-full bg-[#3f3f3f] overflow-hidden">
        <div className="h-full rounded-full" style={{ width: `${score}%`, background: tone }} />
      </div>
      <span className="text-[12px] text-[#f1f1f1] tabular-nums w-8 text-right font-bold">{score}</span>
    </div>
  );
};

export default function SectionScores({ sections = [] }) {
  if (!sections.length) return null;
  return (
    <div className="bg-[#1f1f1f] border border-[#3f3f3f] rounded-[8px] p-5">
      <h3 className="text-[15px] font-bold text-[#f1f1f1] mb-3">Section breakdown</h3>
      <div className="overflow-x-auto">
        <table data-testid={RESULTS.sectionsTable} className="w-full text-left text-[14px]">
          <thead>
            <tr className="text-[12px] uppercase tracking-wider text-[#aaaaaa]">
              <th className="font-bold py-2 pr-2 border-b border-[#3f3f3f]">Section</th>
              <th className="font-bold py-2 pr-2 border-b border-[#3f3f3f]">Range</th>
              <th className="font-bold py-2 pr-2 border-b border-[#3f3f3f]">Score</th>
              <th className="font-bold py-2 border-b border-[#3f3f3f]">Notes</th>
            </tr>
          </thead>
          <tbody>
            {sections.map((s, i) => (
              <tr key={i} className="border-b border-[#3f3f3f] hover:bg-[#282828] transition-colors">
                <td className="py-2.5 pr-2 text-[#f1f1f1] font-bold">{s.name}</td>
                <td className="py-2.5 pr-2 text-[#aaaaaa] font-mono text-[12px]">
                  {fmt(s.start_seconds || 0)} – {fmt(s.end_seconds || 0)}
                </td>
                <td className="py-2.5 pr-2">
                  <ScoreBar score={Math.round(s.score ?? 0)} />
                </td>
                <td className="py-2.5 text-[#aaaaaa] text-[13px]">{s.notes}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
