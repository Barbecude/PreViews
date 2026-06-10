import React, { useState } from "react";
import { RESULTS } from "@/constants/testIds";

const IMPACT_STYLE = {
  high: { text: "#FF0000", bg: "#421717" },
  medium: { text: "#E09033", bg: "#422A17" },
  low: { text: "#4CAF50", bg: "#173B25" },
};

export default function RecommendationList({ recommendations = [] }) {
  const [expanded, setExpanded] = useState(false);
  const sorted = [...recommendations].sort((a, b) => (a.priority ?? 99) - (b.priority ?? 99));
  const visible = expanded ? sorted : sorted.slice(0, 5);

  if (sorted.length === 0) return null;

  return (
    <div className="bg-[#1f1f1f] border border-[#3f3f3f] rounded-[8px] p-5">
      <div className="flex items-baseline justify-between mb-3">
        <h3 className="text-[15px] font-bold text-[#f1f1f1]">Recommendations</h3>
        <div className="text-[12px] text-[#aaaaaa]">{sorted.length} total</div>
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
              <div className="w-7 h-7 shrink-0 rounded-full bg-[#3f3f3f] text-[12px] font-bold text-[#f1f1f1] flex items-center justify-center border border-[#717171]">
                {r.priority ?? i + 1}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <div className="text-[14px] font-bold text-[#f1f1f1]">{r.title}</div>
                  <span
                    className="inline-flex items-center px-1.5 py-0.5 rounded-[4px] text-[11px] font-bold border"
                    style={{ color: impact.text, background: impact.bg, borderColor: impact.text }}
                  >
                    {r.impact ? `${r.impact} impact` : "impact"}
                  </span>
                </div>
                <div className="mt-1.5 text-[13px] text-[#aaaaaa] leading-relaxed">{r.description}</div>
              </div>
            </li>
          );
        })}
      </ol>
      {sorted.length > 5 && (
        <button
          data-testid={RESULTS.recommendationsToggle}
          onClick={() => setExpanded((v) => !v)}
          className="mt-4 text-[13px] text-[#3EA6FF] hover:underline font-bold"
        >
          {expanded ? "Show fewer" : `Show all ${sorted.length}`}
        </button>
      )}
    </div>
  );
}
