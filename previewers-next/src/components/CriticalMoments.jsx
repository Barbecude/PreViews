import React, { useMemo, useState } from "react";
import { AlertTriangle, ArrowDownRight, Zap, Filter, Sparkles, Repeat, HelpCircle, Hourglass } from "lucide-react";
import { RESULTS } from "@/constants/testIds";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

const SEVERITY_STYLE = {
  high: { text: "text-destructive", bg: "bg-destructive/10", label: "Tinggi", badgeVariant: "destructive" },
  medium: { text: "text-orange-500", bg: "bg-orange-500/10", label: "Sedang", badgeVariant: "default" },
  low: { text: "text-primary", bg: "bg-primary/10", label: "Rendah", badgeVariant: "secondary" },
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

const FilterBtn = ({ active, count, onClick, label, colorClass, testId }) => (
  <Button
    variant={active ? "default" : "outline"}
    size="sm"
    data-testid={testId}
    onClick={onClick}
    className="h-7 text-xs px-2.5 rounded-full"
  >
    {colorClass && <span className={`w-2 h-2 rounded-full mr-1.5 ${colorClass}`} />}
    {label}
    <span className={`ml-1 text-[10px] ${active ? "text-primary-foreground/80" : "text-muted-foreground"}`}>{count}</span>
  </Button>
);

const severityRank = { high: 0, medium: 1, low: 2 };

/**
 * @param {{ moments: any[], onSeek?: (time: number) => void }} props
 */
export default function CriticalMoments({ moments = [], onSeek }) {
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
    <Card className="border-border bg-card">
      <CardHeader className="pb-3 flex flex-row items-center justify-between">
        <CardTitle className="text-[15px] font-bold text-foreground">Momen Kritis</CardTitle>
        <div className="flex items-center gap-1.5 text-xs text-muted-foreground font-normal">
          <Filter size={12} /> Tingkat Keparahan
        </div>
      </CardHeader>

      <CardContent>
        <div className="flex flex-wrap gap-2 mb-4">
          <FilterBtn testId={RESULTS.filterAll} active={filter === "all"} count={counts.all} onClick={() => setFilter("all")} label="Semua" />
          <FilterBtn testId={RESULTS.filterHigh} active={filter === "high"} count={counts.high} onClick={() => setFilter("high")} label="Tinggi" colorClass="bg-destructive" />
          <FilterBtn testId={RESULTS.filterMedium} active={filter === "medium"} count={counts.medium} onClick={() => setFilter("medium")} label="Sedang" colorClass="bg-orange-500" />
          <FilterBtn testId={RESULTS.filterLow} active={filter === "low"} count={counts.low} onClick={() => setFilter("low")} label="Rendah" colorClass="bg-primary" />
        </div>

        {sorted.length === 0 ? (
          <div className="text-center py-10 text-sm text-muted-foreground">
            Tidak ada momen kritis pada tingkat ini.
          </div>
        ) : (
          <ul data-testid={RESULTS.criticalMomentsList} className="divide-y divide-border">
            {sorted.map((m, i) => {
              const sev = SEVERITY_STYLE[m.severity] || SEVERITY_STYLE.low;
              const Icon = TYPE_ICON[m.type] || AlertTriangle;
              return (
                <li
                  key={i}
                  data-testid={`${RESULTS.criticalMomentItem}-${i}`}
                  onClick={() => onSeek && m.timestamp_seconds !== undefined && onSeek(m.timestamp_seconds)}
                  className={`py-3 flex items-start gap-3 hover:bg-secondary/30 -mx-2 px-2 rounded-md transition-colors ${onSeek ? "cursor-pointer" : ""}`}
                >
                  <div className={`w-9 h-9 rounded-md flex items-center justify-center shrink-0 border ${sev.bg} border-${m.severity === 'high' ? 'destructive' : m.severity === 'medium' ? 'orange-500' : 'primary'}/30`}>
                    <Icon size={16} className={sev.text} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-sm font-bold text-foreground hover:text-primary transition-colors">
                        {m.timestamp_label || `${Math.floor((m.timestamp_seconds || 0) / 60)}:${Math.floor((m.timestamp_seconds || 0) % 60).toString().padStart(2, '0')}`}
                      </span>
                      <Badge variant={sev.badgeVariant} className="text-[10px] px-1.5 py-0 h-5">
                        {sev.label}
                      </Badge>
                      {m.type && (
                        <Badge variant="outline" className="text-[10px] text-muted-foreground px-1.5 py-0 h-5">
                          {TYPE_LABEL[m.type] || m.type}
                        </Badge>
                      )}
                    </div>
                    <div className="mt-1.5 text-sm text-foreground">{m.description}</div>
                    {m.suggestion && (
                      <div className="mt-2 text-[13px] text-muted-foreground bg-secondary/50 p-2.5 rounded-md border border-border">
                        <span className="text-primary font-bold">Fix · </span>
                        {m.suggestion}
                      </div>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
