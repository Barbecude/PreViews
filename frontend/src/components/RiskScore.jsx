import React from "react";
import { AlertTriangle, ShieldAlert, ShieldCheck, History, BarChart3 } from "lucide-react";
import { RESULTS } from "@/constants/testIds";

const tone = (risk) => {
  if (risk >= 7) return { color: "#FF0000", bg: "#421717", label: "High risk", icon: ShieldAlert };
  if (risk >= 4) return { color: "#E09033", bg: "#422A17", label: "Moderate risk", icon: AlertTriangle };
  return { color: "#4CAF50", bg: "#173B25", label: "Low risk", icon: ShieldCheck };
};

const Arc = ({ value }) => {
  const v = Math.max(0, Math.min(10, value));
  const pct = v / 10;
  const r = 56;
  const c = 2 * Math.PI * r;
  const dash = c * pct;
  const color = v >= 7 ? "#FF0000" : v >= 4 ? "#E09033" : "#4CAF50";
  return (
    <svg width="140" height="140" viewBox="0 0 140 140">
      <circle cx="70" cy="70" r={r} stroke="#3f3f3f" strokeWidth="10" fill="none" />
      <circle
        cx="70"
        cy="70"
        r={r}
        stroke={color}
        strokeWidth="10"
        strokeLinecap="round"
        fill="none"
        strokeDasharray={`${dash} ${c - dash}`}
        transform="rotate(-90 70 70)"
        style={{ transition: "stroke-dasharray 600ms ease" }}
      />
      <text x="70" y="74" textAnchor="middle" fontSize="34" fontWeight="700" fill="#f1f1f1">
        {v.toFixed(1)}
      </text>
      <text x="70" y="92" textAnchor="middle" fontSize="11" fill="#aaaaaa">
        / 10
      </text>
    </svg>
  );
};

export default function RiskScore({ analysis }) {
  const risk = Number(analysis.risk_score ?? 5);
  const t = tone(risk);
  const Icon = t.icon;

  return (
    <div data-testid={RESULTS.riskScore} className="bg-[#1f1f1f] border border-[#3f3f3f] rounded-[8px] p-5 sm:p-6">
      <div className="flex flex-col sm:flex-row gap-6 items-start">
        <div className="flex flex-col items-center">
          <Arc value={risk} />
          <span
            className="mt-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-[4px] text-[12px] font-medium border"
            style={{ color: t.color, background: t.bg, borderColor: t.color }}
          >
            <Icon size={12} />
            {t.label}
          </span>
        </div>

        <div className="flex-1 min-w-0">
          <div className="text-[11px] uppercase tracking-wider text-[#aaaaaa]">Risk score</div>
          <h2 className="text-2xl sm:text-3xl font-bold text-[#f1f1f1] mt-1 leading-snug">
            Where viewers are most likely to leave.
          </h2>
          {analysis.summary_paragraph && (
            <p data-testid={RESULTS.summary} className="mt-3 text-[14px] sm:text-[15px] text-[#f1f1f1] leading-relaxed">
              {analysis.summary_paragraph}
            </p>
          )}
          {analysis.qualitative_findings?.length > 0 && (
            <ul data-testid={RESULTS.qualitativeFindings} className="mt-3 space-y-1.5">
              {analysis.qualitative_findings.slice(0, 6).map((q, i) => (
                <li key={i} className="flex items-start gap-2 text-[13px] text-[#aaaaaa]">
                  <span className="mt-1 w-1.5 h-1.5 rounded-full bg-[#aaaaaa] shrink-0" />
                  <span>{q}</span>
                </li>
              ))}
            </ul>
          )}

          {(analysis.comparison_against_previous || analysis.historical_correlation) && (
            <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-4 pt-5 border-t border-[#3f3f3f]">
              {analysis.comparison_against_previous && (
               <div className="bg-[#282828] p-4 rounded-[8px] border border-[#3f3f3f]">
                  <div className="flex items-center gap-2 text-[12px] font-bold text-[#f1f1f1] mb-2 uppercase tracking-wider">
                    <History size={14} className="text-[#3EA6FF]" />
                    Previous Content
                  </div>
                  <p className="text-[13px] text-[#aaaaaa] leading-relaxed">
                    {analysis.comparison_against_previous}
                  </p>
                </div>
              )}
              {analysis.historical_correlation && (
                <div className="bg-[#282828] p-4 rounded-[8px] border border-[#3f3f3f]">
                  <div className="flex items-center gap-2 text-[12px] font-bold text-[#f1f1f1] mb-2 uppercase tracking-wider">
                    <BarChart3 size={14} className="text-[#3EA6FF]" />
                    Channel Analytics
                  </div>
                  <p className="text-[13px] text-[#aaaaaa] leading-relaxed">
                    {analysis.historical_correlation}
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
