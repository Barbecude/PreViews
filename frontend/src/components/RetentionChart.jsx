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

const SEVERITY_COLOR = {
  high: "#FF0000",
  medium: "#E09033",
  low: "#3EA6FF",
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
    <div className="rounded-[6px] border border-[#3f3f3f] bg-[#282828] shadow-[0_4px_12px_rgba(0,0,0,0.8)] px-3 py-2 text-[12px]">
      <div className="text-[#aaaaaa]">{fmt(p.time_seconds)}</div>
      <div className="font-bold text-[#f1f1f1]">{p.retention_percent}% retention</div>
      {p.label && <div className="text-[11px] text-[#aaaaaa] mt-0.5">{p.label}</div>}
    </div>
  );
};

export default function RetentionChart({ data = [], criticalMoments = [] }) {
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
    <div
      data-testid={RESULTS.chartContainer}
      className="w-full bg-[#1f1f1f] border border-[#3f3f3f] rounded-[8px] p-5"
    >
      <div className="flex items-baseline justify-between mb-3">
        <h3 className="text-[15px] font-bold text-[#f1f1f1]">Retention curve <span className="text-[12px] font-normal text-[#aaaaaa]">· directional estimate</span></h3>
        <div className="text-[12px] text-[#aaaaaa]">Time axis in mm:ss</div>
      </div>
      <div style={{ width: "100%", height: 280 }}>
        <ResponsiveContainer>
          <AreaChart data={safeData} margin={{ top: 12, right: 16, left: -8, bottom: 0 }}>
            <defs>
              <linearGradient id="retentionFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#3EA6FF" stopOpacity={0.15} />
                <stop offset="100%" stopColor="#3EA6FF" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="#3f3f3f" strokeDasharray="0" vertical={false} />
            <XAxis
              dataKey="time_seconds"
              type="number"
              domain={[0, xMax || 1]}
              ticks={ticks}
              tickFormatter={(v) => fmt(v)}
              tickLine={false}
              axisLine={false}
              stroke="#aaaaaa"
            />
            <YAxis
              domain={[0, 100]}
              ticks={[0, 25, 50, 75, 100]}
              tickFormatter={(v) => `${v}%`}
              tickLine={false}
              axisLine={false}
              width={42}
              stroke="#aaaaaa"
            />
            <Tooltip content={<CustomTooltip />} />
            <Area
              type="monotone"
              dataKey="retention_percent"
              stroke="#3EA6FF"
              strokeWidth={3}
              fill="url(#retentionFill)"
              dot={false}
              activeDot={{ r: 5, stroke: "#3EA6FF", fill: "#0f0f0f", strokeWidth: 2 }}
              isAnimationActive
            />
            {criticalMoments.map((m, i) => (
              <ReferenceLine
                key={`ref-${i}`}
                x={m.timestamp_seconds}
                stroke={SEVERITY_COLOR[m.severity] || "#aaaaaa"}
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
                fill={SEVERITY_COLOR[m.severity] || "#aaaaaa"}
                stroke="#0f0f0f"
                strokeWidth={2}
                ifOverflow="extendDomain"
              />
            ))}
          </AreaChart>
        </ResponsiveContainer>
      </div>

      <div className="flex flex-wrap items-center gap-4 mt-3 pt-3 border-t border-[#3f3f3f]">
        <div className="flex items-center gap-1.5 text-[12px] text-[#aaaaaa]">
          <span className="w-2.5 h-2.5 rounded-full bg-[#FF0000]" /> High severity
        </div>
        <div className="flex items-center gap-1.5 text-[12px] text-[#aaaaaa]">
          <span className="w-2.5 h-2.5 rounded-full bg-[#E09033]" /> Medium
        </div>
        <div className="flex items-center gap-1.5 text-[12px] text-[#aaaaaa]">
          <span className="w-2.5 h-2.5 rounded-full bg-[#3EA6FF]" /> Low
        </div>
      </div>
    </div>
  );
}
