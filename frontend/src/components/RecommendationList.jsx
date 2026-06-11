import React, { useState } from "react";
import { RESULTS } from "@/constants/testIds";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

const IMPACT_STYLE = {
  high: { text: "text-destructive", bg: "bg-destructive/10", badgeVariant: "destructive" },
  medium: { text: "text-orange-500", bg: "bg-orange-500/10", badgeVariant: "default" },
  low: { text: "text-primary", bg: "bg-primary/10", badgeVariant: "secondary" },
};

export default function RecommendationList({ recommendations = [] }) {
  const [expanded, setExpanded] = useState(false);
  const sorted = [...recommendations].sort((a, b) => (a.priority ?? 99) - (b.priority ?? 99));
  const visible = expanded ? sorted : sorted.slice(0, 5);

  if (sorted.length === 0) return null;

  return (
    <Card className="border-border bg-card">
      <CardHeader className="pb-3 flex flex-row items-baseline justify-between">
        <CardTitle className="text-[15px] font-bold text-foreground">Rekomendasi</CardTitle>
        <div className="text-xs text-muted-foreground font-normal">{sorted.length} total</div>
      </CardHeader>
      <CardContent>
        <ol data-testid={RESULTS.recommendationsList} className="space-y-4">
          {visible.map((r, i) => {
            const impact = IMPACT_STYLE[r.impact] || IMPACT_STYLE.low;
            return (
              <li
                key={i}
                data-testid={`${RESULTS.recommendationItem}-${i}`}
                className="flex items-start gap-3"
              >
                <div className="w-7 h-7 shrink-0 rounded-full bg-secondary text-xs font-bold text-foreground flex items-center justify-center border border-border">
                  {r.priority ?? i + 1}
                </div>
                <div className="flex-1 min-w-0 mt-0.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <div className="text-sm font-bold text-foreground">{r.title}</div>
                    <Badge variant={impact.badgeVariant} className="text-[10px] px-1.5 py-0 h-5 capitalize">
                      {r.impact ? `Dampak ${r.impact === 'high' ? 'tinggi' : r.impact === 'medium' ? 'sedang' : 'rendah'}` : "Dampak"}
                    </Badge>
                  </div>
                  <div className="mt-1.5 text-sm text-muted-foreground leading-relaxed">{r.description}</div>
                </div>
              </li>
            );
          })}
        </ol>
        {sorted.length > 5 && (
          <Button
            variant="link"
            data-testid={RESULTS.recommendationsToggle}
            onClick={() => setExpanded((v) => !v)}
            className="mt-4 h-auto p-0 text-sm font-bold text-primary"
          >
            {expanded ? "Tampilkan lebih sedikit" : `Tampilkan semua ${sorted.length}`}
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
