import React, { useMemo, useState } from "react";
import { AlertTriangle, ArrowDownRight, Zap, Filter, Sparkles, Repeat, HelpCircle, Hourglass } from "lucide-react";
import { RESULTS } from "@/constants/testIds";

const SEVERITY_STYLE = {
  high: { text: "#FF0000", bg: "#421717", label: "High" },
  medium: { text: "#E09033", bg: "#422A17", label: "Medium" },
  low: { text: "#3EA6FF", bg: "#1F3142", label: "Low" },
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
        ? "bg-[#f1f1f1] text-[#0f0f0f] border-[#f1f1f1] font-bold"
        : "bg-[#282828] text-[#aaaaaa] border-[#3f3f3f] hover:bg-[#3f3f3f] hover:text-[#f1f1f1]"
    }`}
  >
    {color && <span className="w-2 h-2 rounded-full" style={{ background: color }} />}
    {label}
    <span className={`ml-1 text-[11px] ${active ? "text-[#0f0f0f]/80" : "text-[#717171]"}`}>{count}</span>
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
    <div className="bg-[#1f1f1f] border border-[#3f3f3f] rounded-[8px] p-5">
      <div className="flex items-baseline justify-between mb-4">
        <h3 className="text-[15px] font-bold text-[#f1f1f1]">Critical moments</h3>
        <div className="flex items-center gap-1.5 text-[12px] text-[#aaaaaa]">
          <Filter size={12} /> Severity
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5 mb-4">
        <FilterBtn testId={RESULTS.filterAll} active={filter === "all"} count={counts.all} onClick={() => setFilter("all")} label="All" />
        <FilterBtn testId={RESULTS.filterHigh} active={filter === "high"} count={counts.high} onClick={() => setFilter("high")} label="High" color="#FF0000" />
        <FilterBtn testId={RESULTS.filterMedium} active={filter === "medium"} count={counts.medium} onClick={() => setFilter("medium")} label="Medium" color="#E09033" />
        <FilterBtn testId={RESULTS.filterLow} active={filter === "low"} count={counts.low} onClick={() => setFilter("low")} label="Low" color="#3EA6FF" />
      </div>

      {sorted.length === 0 ? (
        <div className="text-center py-10 text-[13px] text-[#aaaaaa]">
          No critical moments flagged at this severity.
        </div>
      ) : (
        <ul data-testid={RESULTS.criticalMomentsList} className="divide-y divide-[#3f3f3f]">
          {sorted.map((m, i) => {
            const sev = SEVERITY_STYLE[m.severity] || SEVERITY_STYLE.low;
            const Icon = TYPE_ICON[m.type] || AlertTriangle;
            return (
              <li
                key={i}
                data-testid={`${RESULTS.criticalMomentItem}-${i}`}
                className="py-3 flex items-start gap-3 hover:bg-[#282828] -mx-2 px-2 rounded-[4px] transition-colors"
              >
                <div className="w-9 h-9 rounded-[6px] flex items-center justify-center shrink-0 border" style={{ background: sev.bg, borderColor: sev.text }}>
                  <Icon size={16} style={{ color: sev.text }} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono text-[13px] font-bold text-[#f1f1f1]">{m.timestamp_label || "0:00"}</span>
                    <span className="inline-flex items-center px-1.5 py-0.5 rounded-[4px] text-[11px] font-bold border" style={{ color: sev.text, background: sev.bg, borderColor: sev.text }}>
                      {sev.label}
                    </span>
                    <span className="inline-flex items-center px-1.5 py-0.5 rounded-[4px] text-[11px] text-[#aaaaaa] bg-[#282828] border border-[#3f3f3f]">
                      {TYPE_LABEL[m.type] || m.type}
                    </span>
                  </div>
                  <div className="mt-1.5 text-[14px] text-[#f1f1f1]">{m.description}</div>
                  {m.suggestion && (
                    <div className="mt-1.5 text-[13px] text-[#aaaaaa] bg-[#282828] p-2 rounded-[6px] border border-[#3f3f3f]">
                      <span className="text-[#3EA6FF] font-bold">Fix · </span>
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
