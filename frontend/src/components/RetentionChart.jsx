import React, { useMemo } from "react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ReferenceDot,
  ReferenceLine,
  ResponsiveContainer,
  CartesianGrid,
  Area,
  AreaChart,
} from "recharts";
import { RESULTS } from "@/constants/testIds";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";

const SEVERITY_COLOR = {
  high: "var(--color-destructive)",
  medium: "#f59e0b",
  low: "var(--color-primary)",
};

const fmt = (s) => {
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return `${m}:${sec.toString().padStart(2, "0")}`;
};

const CustomTooltip = ({ active, payload }) => {
  if (!active || !payload || !payload.length) return null;
  const p = payload[0].payload;
  return (
    <Card className="shadow-lg border-border bg-card px-3 py-2 text-xs border rounded-md">
      <div className="text-muted-foreground">{fmt(p.time_seconds)}</div>
      <div className="font-bold text-foreground">{p.retention_percent}% retention</div>
      {p.label && <div className="text-[11px] text-muted-foreground mt-0.5">{p.label}</div>}
    </Card>
  );
};

export default function RetentionChart({ data = [], criticalMoments = [], previewMode = false }) {
  const safeData = useMemo(() => {
    return (data || [])
      .filter((p) => typeof p.time_seconds === "number" && typeof p.retention_percent === "number")
      .sort((a, b) => a.time_seconds - b.time_seconds);
  }, [data]);

  const xMax = safeData.length ? safeData[safeData.length - 1].time_seconds : 0;
  const ticks = useMemo(() => {
    if (!xMax) return [];
    const step = xMax > 600 ? 120 : xMax > 300 ? 60 : 30;
    const arr = [];
    for (let t = 0; t <= xMax; t += step) arr.push(t);
    if (arr[arr.length - 1] !== xMax) arr.push(xMax);
    return arr;
  }, [xMax]);

  return (
    <Card data-testid={RESULTS.chartContainer} className={previewMode ? "w-full border-0 shadow-none bg-transparent" : "w-full bg-card border-border"}>
      {!previewMode && (
        <CardHeader className="pb-0 mb-3">
          <div className="flex items-baseline justify-between">
            <CardTitle className="text-[15px] font-bold text-foreground">
              Kurva Retensi <span className="text-xs font-normal text-muted-foreground">· estimasi direksional</span>
            </CardTitle>
            <div className="text-xs text-muted-foreground">Sumbu waktu dalam mm:ss</div>
          </div>
        </CardHeader>
      )}
      
      <CardContent className={previewMode ? "p-0" : ""}>
        <div style={{ width: "100%", height: 280 }}>
          <ResponsiveContainer>
            <AreaChart data={safeData} margin={{ top: 12, right: 16, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="retentionFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--color-primary)" stopOpacity={0.15} />
                  <stop offset="100%" stopColor="var(--color-primary)" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="var(--color-border)" strokeDasharray="0" vertical={false} />
              <XAxis
                dataKey="time_seconds"
                type="number"
                domain={[0, xMax || 1]}
                ticks={ticks}
                tickFormatter={(v) => fmt(v)}
                tickLine={false}
                axisLine={false}
                stroke="var(--color-muted-foreground)"
                fontSize={12}
              />
              <YAxis
                domain={[0, 100]}
                ticks={[0, 25, 50, 75, 100]}
                tickFormatter={(v) => `${v}%`}
                tickLine={false}
                axisLine={false}
                width={48}
                stroke="var(--color-muted-foreground)"
                fontSize={12}
              />
              <Tooltip content={<CustomTooltip />} />
              <Area
                type="monotone"
                dataKey="retention_percent"
                stroke="var(--color-primary)"
                strokeWidth={3}
                fill="url(#retentionFill)"
                dot={false}
                activeDot={{ r: 5, stroke: "var(--color-primary)", fill: "var(--color-background)", strokeWidth: 2 }}
                isAnimationActive
              />
              {criticalMoments.map((m, i) => (
                <ReferenceLine
                  key={`ref-${i}`}
                  x={m.timestamp_seconds}
                  stroke={SEVERITY_COLOR[m.severity] || "var(--color-muted-foreground)"}
                  strokeDasharray="2 3"
                  strokeOpacity={0.8}
                />
              ))}
              {criticalMoments.map((m, i) => (
                <ReferenceDot
                  key={`dot-${i}`}
                  x={m.timestamp_seconds}
                  y={(() => {
                    const near = safeData.reduce((acc, p) =>
                      Math.abs(p.time_seconds - m.timestamp_seconds) < Math.abs(acc.time_seconds - m.timestamp_seconds)
                        ? p
                        : acc,
                    safeData[0] || { time_seconds: 0, retention_percent: 50 });
                    return near?.retention_percent ?? 50;
                  })()}
                  r={5}
                  fill={SEVERITY_COLOR[m.severity] || "var(--color-muted-foreground)"}
                  stroke="var(--color-background)"
                  strokeWidth={2}
                  ifOverflow="extendDomain"
                />
              ))}
            </AreaChart>
          </ResponsiveContainer>
        </div>

        {!previewMode && (
          <div className="flex flex-wrap items-center gap-4 mt-3 pt-3 border-t border-border">
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <span className="w-2.5 h-2.5 rounded-full bg-destructive" /> Keparahan Tinggi
            </div>
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <span className="w-2.5 h-2.5 rounded-full bg-[#f59e0b]" /> Sedang
            </div>
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <span className="w-2.5 h-2.5 rounded-full bg-primary" /> Rendah
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
