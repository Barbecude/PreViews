import React, { useMemo, useState } from "react";
import { AlertTriangle, ArrowDownRight, Zap, Filter, Sparkles, Repeat, HelpCircle, Hourglass } from "lucide-react";
import { RESULTS } from "@/constants/testIds";

const SEVERITY_STYLE = {
  high: { text: "#E03E3E", bg: "#FBE4E4", label: "High" },
  medium: { text: "#D9730D", bg: "#FADEC9", label: "Medium" },
  low: { text: "#2383E2", bg: "#D3E5EF", label: "Low" },
};

const TYPE_ICON = {
  slow_hook: Hourglass,
  off_topic: ArrowDownRight,
  dead_zone: AlertTriangle,
  confusing: HelpCircle,
  repetitive: Repeat,
  spike: Sparkles,
  strong_moment: Zap,
};

const TYPE_LABEL = {
  slow_hook: "Slow hook",
  off_topic: "Off-topic",
  dead_zone: "Dead zone",
  confusing: "Confusing",
  repetitive: "Repetitive",
  spike: "Spike",
  strong_moment: "Strong moment",
};

const FilterBtn = ({ active, count, onClick, label, color, testId }) => (
  <button
    data-testid={testId}
    onClick={onClick}
    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[6px] text-[12px] border transition-colors ${
      active
        ? "bg-[#37352F] text-white border-[#37352F]"
        : "bg-white text-[#37352F] border-[#E9E9E7] hover:bg-[#F7F7F5]"
    }`}
  >
    {color && <span className="w-1.5 h-1.5 rounded-full" style={{ background: color }} />}
    {label}
    <span className={`ml-1 text-[11px] ${active ? "text-white/80" : "text-[#9B9A97]"}`}>{count}</span>
  </button>
);

const severityRank = { high: 0, medium: 1, low: 2 };

export default function CriticalMoments({ moments = [] }) {
  const [filter, setFilter] = useState("all");

  const counts = useMemo(() => {
    const c = { all: moments.length, high: 0, medium: 0, low: 0 };
    moments.forEach((m) => {
      if (c[m.severity] !== undefined) c[m.severity] += 1;
    });
    return c;
  }, [moments]);

  const sorted = useMemo(() => {
    const arr = filter === "all" ? moments : moments.filter((m) => m.severity === filter);
    return [...arr].sort((a, b) => {
      const sr = (severityRank[a.severity] ?? 9) - (severityRank[b.severity] ?? 9);
      if (sr !== 0) return sr;
      return (a.timestamp_seconds || 0) - (b.timestamp_seconds || 0);
    });
  }, [moments, filter]);

  return (
    <div className="bg-white border border-[#E9E9E7] rounded-[8px] p-5">
      <div className="flex items-baseline justify-between mb-4">
        <h3 className="text-[15px] font-semibold text-[#37352F]">Critical moments</h3>
        <div className="flex items-center gap-1.5 text-[12px] text-[#787774]">
          <Filter size={12} /> Severity
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5 mb-4">
        <FilterBtn testId={RESULTS.filterAll} active={filter === "all"} count={counts.all} onClick={() => setFilter("all")} label="All" />
        <FilterBtn testId={RESULTS.filterHigh} active={filter === "high"} count={counts.high} onClick={() => setFilter("high")} label="High" color="#E03E3E" />
        <FilterBtn testId={RESULTS.filterMedium} active={filter === "medium"} count={counts.medium} onClick={() => setFilter("medium")} label="Medium" color="#D9730D" />
        <FilterBtn testId={RESULTS.filterLow} active={filter === "low"} count={counts.low} onClick={() => setFilter("low")} label="Low" color="#2383E2" />
      </div>

      {sorted.length === 0 ? (
        <div className="text-center py-10 text-[13px] text-[#9B9A97]">
          No critical moments flagged at this severity.
        </div>
      ) : (
        <ul data-testid={RESULTS.criticalMomentsList} className="divide-y divide-[#F3F3F1]">
          {sorted.map((m, i) => {
            const sev = SEVERITY_STYLE[m.severity] || SEVERITY_STYLE.low;
            const Icon = TYPE_ICON[m.type] || AlertTriangle;
            return (
              <li
                key={i}
                data-testid={`${RESULTS.criticalMomentItem}-${i}`}
                className="py-3 flex items-start gap-3 hover:bg-[#FAFAF9] -mx-2 px-2 rounded-[4px] transition-colors"
              >
                <div className="w-9 h-9 rounded-[6px] flex items-center justify-center shrink-0" style={{ background: sev.bg }}>
                  <Icon size={16} style={{ color: sev.text }} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono text-[13px] text-[#37352F]">{m.timestamp_label || "0:00"}</span>
                    <span className="inline-flex items-center px-1.5 py-0.5 rounded-[4px] text-[11px] font-medium" style={{ color: sev.text, background: sev.bg }}>
                      {sev.label}
                    </span>
                    <span className="inline-flex items-center px-1.5 py-0.5 rounded-[4px] text-[11px] text-[#787774] bg-[#F3F3F1]">
                      {TYPE_LABEL[m.type] || m.type}
                    </span>
                  </div>
                  <div className="mt-1 text-[14px] text-[#37352F]">{m.description}</div>
                  {m.suggestion && (
                    <div className="mt-1 text-[13px] text-[#787774]">
                      <span className="text-[#37352F] font-medium">Fix · </span>
                      {m.suggestion}
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
