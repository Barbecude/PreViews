import React from "react";
import { RESULTS } from "@/constants/testIds";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";

const tone = (score, inverted = false) => {
  const v = inverted ? 100 - score : score;
  if (v >= 70) return { label: inverted ? "Low" : "Strong", variant: "default" };
  if (v >= 40) return { label: "Average", variant: "secondary" };
  return { label: inverted ? "High" : "Weak", variant: "destructive" };
};

const ScoreCard = ({ label, value, inverted, hint, testId }) => {
  const v = Math.round(value ?? 0);
  const t = tone(v, inverted);
  
  return (
    <Card data-testid={testId} className="flex-1 min-w-[150px] bg-card border-border shadow-sm">
      <CardContent className="p-4">
        <div className="flex items-center justify-between mb-2">
          <div className="text-[11px] uppercase tracking-wider text-muted-foreground">{label}</div>
          <Badge variant={t.variant} className="text-[10px] font-medium px-1.5 py-0.5 h-5 rounded-[4px]">
            {t.label}
          </Badge>
        </div>
        <div className="mt-2 flex items-baseline gap-1 mb-2">
          <span className="text-2xl font-bold text-foreground">{v}</span>
          <span className="text-[13px] text-muted-foreground">/ 100</span>
        </div>
        
        <Progress value={v} className="mt-2 h-1.5" />
        
        {hint && <div className="mt-2 text-[11px] text-muted-foreground">{hint}</div>}
      </CardContent>
    </Card>
  );
};

const fmt = (s) => {
  if (!s && s !== 0) return "—";
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  if (m === 0) return `${sec}s`;
  return `${m}m ${sec.toString().padStart(2, "0")}s`;
};

export default function SubScores({ analysis }) {
  return (
    <div className="space-y-4">
      <div data-testid={RESULTS.subScores} className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <ScoreCard testId={RESULTS.hookScore} label="Hook" value={analysis.hook_score} hint="Power of the first 15s" />
        <ScoreCard testId={RESULTS.pacingScore} label="Pacing" value={analysis.pacing_score} hint="Energy & cuts" />
        <ScoreCard testId={RESULTS.curiosityScore} label="Curiosity" value={analysis.curiosity_score} hint="Open loops & payoffs" />
        <ScoreCard testId={RESULTS.boredomScore} label="Boredom" value={analysis.boredom_score} inverted hint="Lower is better" />
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Card data-testid={RESULTS.overallScore} className="bg-card border-border shadow-sm">
          <CardContent className="p-4">
            <div className="text-[11px] uppercase tracking-wider text-muted-foreground">Overall</div>
            <div className="mt-2 text-2xl font-bold text-foreground">{Math.round(analysis.overall_score ?? 0)}</div>
            <div className="text-xs text-muted-foreground">/ 100</div>
          </CardContent>
        </Card>
        <Card data-testid={RESULTS.first30s} className="bg-card border-border shadow-sm">
          <CardContent className="p-4">
            <div className="text-[11px] uppercase tracking-wider text-muted-foreground">First 30s</div>
            <div className="mt-2 text-2xl font-bold text-foreground">{Math.round(analysis.first_30s_retention_percent ?? 0)}%</div>
            <div className="text-xs text-muted-foreground">retention</div>
          </CardContent>
        </Card>
        <Card data-testid={RESULTS.avgDuration} className="bg-card border-border shadow-sm">
          <CardContent className="p-4">
            <div className="text-[11px] uppercase tracking-wider text-muted-foreground">Avg view</div>
            <div className="mt-2 text-2xl font-bold text-foreground">{fmt(analysis.estimated_avg_view_duration_seconds)}</div>
            <div className="text-xs text-muted-foreground">est. duration</div>
          </CardContent>
        </Card>
        <Card className="bg-card border-border shadow-sm">
          <CardContent className="p-4">
            <div className="text-[11px] uppercase tracking-wider text-muted-foreground">Length</div>
            <div className="mt-2 text-2xl font-bold text-foreground">{fmt(analysis.estimated_video_length_seconds)}</div>
            <div className="text-xs text-muted-foreground">estimated</div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
