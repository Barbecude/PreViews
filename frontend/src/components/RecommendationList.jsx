import React, { useState } from "react";
import { RESULTS } from "@/constants/testIds";

const IMPACT_STYLE = {
  high: { text: "#E03E3E", bg: "#FBE4E4" },
  medium: { text: "#D9730D", bg: "#FADEC9" },
  low: { text: "#0F7B6C", bg: "#DBEDDB" },
};

export default function RecommendationList({ recommendations = [] }) {
  const [expanded, setExpanded] = useState(false);
  const sorted = [...recommendations].sort((a, b) => (a.priority ?? 99) - (b.priority ?? 99));
  const visible = expanded ? sorted : sorted.slice(0, 5);

  if (sorted.length === 0) return null;

  return (
    <div className="bg-white border border-[#E9E9E7] rounded-[8px] p-5">
      <div className="flex items-baseline justify-between mb-3">
        <h3 className="text-[15px] font-semibold text-[#37352F]">Recommendations</h3>
        <div className="text-[12px] text-[#787774]">{sorted.length} total</div>
      </div>
      <ol data-testid={RESULTS.recommendationsList} className="space-y-3">
        {visible.map((r, i) => {
          const impact = IMPACT_STYLE[r.impact] || IMPACT_STYLE.low;
          return (
            <li
              key={i}
              data-testid={`${RESULTS.recommendationItem}-${i}`}
              className="flex items-start gap-3"
            >
              <div className="w-7 h-7 shrink-0 rounded-full bg-[#F7F7F5] text-[12px] font-semibold text-[#37352F] flex items-center justify-center">
                {r.priority ?? i + 1}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <div className="text-[14px] font-medium text-[#37352F]">{r.title}</div>
                  <span
                    className="inline-flex items-center px-1.5 py-0.5 rounded-[4px] text-[11px] font-medium"
                    style={{ color: impact.text, background: impact.bg }}
                  >
                    {r.impact ? `${r.impact} impact` : "impact"}
                  </span>
                </div>
                <div className="mt-1 text-[13px] text-[#787774] leading-relaxed">{r.description}</div>
              </div>
            </li>
          );
        })}
      </ol>
      {sorted.length > 5 && (
        <button
          data-testid={RESULTS.recommendationsToggle}
          onClick={() => setExpanded((v) => !v)}
          className="mt-4 text-[13px] text-[#2383E2] hover:underline"
        >
          {expanded ? "Show fewer" : `Show all ${sorted.length}`}
        </button>
      )}
    </div>
  );
}
