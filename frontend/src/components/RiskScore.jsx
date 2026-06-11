import React from "react";
import { AlertTriangle, ShieldAlert, ShieldCheck, History, BarChart3 } from "lucide-react";
import { RESULTS } from "@/constants/testIds";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

const tone = (score) => {
  if (score >= 7) return { label: "High retention", icon: ShieldCheck, badgeVariant: "default" };
  if (score >= 4) return { label: "Moderate retention", icon: AlertTriangle, badgeVariant: "secondary" };
  return { label: "Low retention", icon: ShieldAlert, badgeVariant: "destructive" };
};

const Arc = ({ value }) => {
  const v = Math.max(0, Math.min(10, value));
  const pct = v / 10;
  const r = 56;
  const c = 2 * Math.PI * r;
  const dash = c * pct;
  const color = v >= 7 ? "var(--color-primary)" : v >= 4 ? "#f59e0b" : "var(--color-destructive)";
  return (
    <svg width="140" height="140" viewBox="0 0 140 140" className="drop-shadow-sm">
      <circle cx="70" cy="70" r={r} className="stroke-muted" strokeWidth="10" fill="none" />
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
      <text x="70" y="74" textAnchor="middle" fontSize="34" fontWeight="700" className="fill-foreground">
        {v.toFixed(1)}
      </text>
      <text x="70" y="92" textAnchor="middle" fontSize="11" className="fill-muted-foreground">
        / 10
      </text>
    </svg>
  );
};

export default function RiskScore({ analysis }) {
  const score = analysis.retention_score !== undefined 
    ? Number(analysis.retention_score) 
    : (analysis.risk_score !== undefined ? 10 - Number(analysis.risk_score) : 5);
  const t = tone(score);
  const Icon = t.icon;

  return (
    <Card data-testid={RESULTS.riskScore} className="border-border bg-card">
      <CardContent className="p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row gap-6 items-start">
          <div className="flex flex-col items-center">
            <Arc value={score} />
            <Badge
              variant={t.badgeVariant}
              className="mt-2 inline-flex items-center gap-1"
            >
              <Icon size={12} />
              {t.label}
            </Badge>
          </div>

          <div className="flex-1 min-w-0">
            <div className="text-xs uppercase tracking-wider text-muted-foreground">Retention score</div>
            <h2 className="text-2xl sm:text-3xl font-bold text-foreground mt-1 leading-snug flex items-center gap-2">
              Predicted viewer retention
            </h2>
            {analysis.summary_paragraph && (
              <p data-testid={RESULTS.summary} className="mt-3 text-sm sm:text-[15px] text-foreground leading-relaxed">
                {analysis.summary_paragraph}
              </p>
            )}
            {analysis.qualitative_findings?.length > 0 && (
              <ul data-testid={RESULTS.qualitativeFindings} className="mt-3 space-y-1.5">
                {analysis.qualitative_findings.slice(0, 6).map((q, i) => (
                  <li key={i} className="flex items-start gap-2 text-[13px] text-muted-foreground">
                    <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-muted-foreground shrink-0" />
                    <span>{q}</span>
                  </li>
                ))}
              </ul>
            )}

            {(analysis.comparison_against_previous || analysis.historical_correlation) && (
              <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-4 pt-5 border-t border-border">
                {analysis.comparison_against_previous && (
                 <Card className="p-4 bg-secondary/30 shadow-none border-border">
                    <div className="flex items-center gap-2 text-xs font-bold text-foreground mb-2 uppercase tracking-wider">
                      <History size={14} className="text-primary" />
                      Previous Content
                    </div>
                    <p className="text-[13px] text-muted-foreground leading-relaxed whitespace-pre-wrap">
                      {analysis.comparison_against_previous}
                    </p>
                  </Card>
                )}
                {analysis.historical_correlation && (
                  <Card className="p-4 bg-secondary/30 shadow-none border-border">
                    <div className="flex items-center gap-2 text-xs font-bold text-foreground mb-2 uppercase tracking-wider">
                      <BarChart3 size={14} className="text-primary" />
                      Channel Analytics
                    </div>
                    <p className="text-[13px] text-muted-foreground leading-relaxed whitespace-pre-wrap">
                      {analysis.historical_correlation}
                    </p>
                  </Card>
                )}
              </div>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
