import React from "react";
import { AlertTriangle, ShieldAlert, ShieldCheck } from "lucide-react";
import { RESULTS } from "@/constants/testIds";

const tone = (risk) => {
  if (risk >= 7) return { color: "#E03E3E", bg: "#FBE4E4", label: "High risk", icon: ShieldAlert };
  if (risk >= 4) return { color: "#D9730D", bg: "#FADEC9", label: "Moderate risk", icon: AlertTriangle };
  return { color: "#0F7B6C", bg: "#DBEDDB", label: "Low risk", icon: ShieldCheck };
};

const Arc = ({ value }) => {
  const v = Math.max(0, Math.min(10, value));
  const pct = v / 10;
  const r = 56;
  const c = 2 * Math.PI * r;
  const dash = c * pct;
  const color = v >= 7 ? "#E03E3E" : v >= 4 ? "#D9730D" : "#0F7B6C";
  return (
    <svg width="140" height="140" viewBox="0 0 140 140">
      <circle cx="70" cy="70" r={r} stroke="#F3F3F1" strokeWidth="10" fill="none" />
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
      <text x="70" y="74" textAnchor="middle" fontSize="34" fontWeight="700" fill="#37352F">
        {v.toFixed(1)}
      </text>
      <text x="70" y="92" textAnchor="middle" fontSize="11" fill="#9B9A97">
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
    <div data-testid={RESULTS.riskScore} className="bg-white border border-[#E9E9E7] rounded-[8px] p-5 sm:p-6">
      <div className="flex flex-col sm:flex-row gap-6 items-start">
        <div className="flex flex-col items-center">
          <Arc value={risk} />
          <span
            className="mt-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-[4px] text-[12px] font-medium"
            style={{ color: t.color, background: t.bg }}
          >
            <Icon size={12} />
            {t.label}
          </span>
        </div>

        <div className="flex-1 min-w-0">
          <div className="text-[11px] uppercase tracking-wider text-[#9B9A97]">Risk score</div>
          <h2 className="text-2xl sm:text-3xl font-bold text-[#37352F] mt-1 leading-snug">
            Where viewers are most likely to leave.
          </h2>
          {analysis.summary_paragraph && (
            <p data-testid={RESULTS.summary} className="mt-3 text-[14px] sm:text-[15px] text-[#37352F] leading-relaxed">
              {analysis.summary_paragraph}
            </p>
          )}
          {analysis.qualitative_findings?.length > 0 && (
            <ul data-testid={RESULTS.qualitativeFindings} className="mt-3 space-y-1.5">
              {analysis.qualitative_findings.slice(0, 6).map((q, i) => (
                <li key={i} className="flex items-start gap-2 text-[13px] text-[#37352F]">
                  <span className="mt-1 w-1.5 h-1.5 rounded-full bg-[#37352F] shrink-0" />
                  <span>{q}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
