import React from "react";
import { RESULTS } from "@/constants/testIds";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Progress } from "@/components/ui/progress";

const fmt = (s) => {
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return `${m}:${sec.toString().padStart(2, "0")}`;
};

const ScoreBar = ({ score }) => {
  return (
    <div className="flex items-center gap-2 min-w-[120px]">
      <Progress value={score} className="flex-1 h-1.5" />
      <span className="text-xs text-foreground tabular-nums w-8 text-right font-bold">{score}</span>
    </div>
  );
};

export default function SectionScores({ sections = [] }) {
  if (!sections.length) return null;
  return (
    <Card className="border-border bg-card">
      <CardHeader className="pb-3">
        <CardTitle className="text-[15px] font-bold text-foreground">Section breakdown</CardTitle>
      </CardHeader>
      <CardContent>
        <Table data-testid={RESULTS.sectionsTable}>
          <TableHeader>
            <TableRow className="border-border hover:bg-transparent">
              <TableHead className="font-bold uppercase text-xs tracking-wider">Section</TableHead>
              <TableHead className="font-bold uppercase text-xs tracking-wider">Range</TableHead>
              <TableHead className="font-bold uppercase text-xs tracking-wider">Score</TableHead>
              <TableHead className="font-bold uppercase text-xs tracking-wider">Notes</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {sections.map((s, i) => (
              <TableRow key={i} className="border-border">
                <TableCell className="font-bold text-foreground">{s.name}</TableCell>
                <TableCell className="font-mono text-xs text-muted-foreground">
                  {fmt(s.start_seconds || 0)} – {fmt(s.end_seconds || 0)}
                </TableCell>
                <TableCell>
                  <ScoreBar score={Math.round(s.score ?? 0)} />
                </TableCell>
                <TableCell className="text-sm text-muted-foreground">{s.notes}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
