import React, { useEffect, useState } from "react";
import { toast } from "sonner";
import { Clock, Trash2, Activity } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { formatDistanceToNow } from "date-fns";
import { id as idLocale, enUS as enLocale } from "date-fns/locale";
import { useTranslation } from "@/hooks/useTranslation";

const MODEL_LABELS = {
  "gemini-2.5-flash": "Gemini 2.5 Flash",
  "gemini-2.5-pro": "Gemini 2.5 Pro",
  "llama-3.3-70b-versatile": "Llama 3.3 70B",
  "claude-sonnet-4-20250514": "Claude Sonnet 4",
  "gpt-4o-mini": "GPT-4o Mini",
  "gpt-4o": "GPT-4o",
  "llama-3.2-11b-vision-preview": "Llama 3.2 11B Vision",
};

const getModelInfo = (val) => {
  if (!val) return { label: "AI", icon: null };
  const lower = val.toLowerCase();
  const exactLabel = MODEL_LABELS[val] || val;
  
  if (lower.includes("gemini")) return { label: exactLabel, icon: "/icon/gemini.png" };
  if (lower.includes("llama")) return { label: exactLabel, icon: "/icon/llama.png" };
  if (lower.includes("claude")) return { label: exactLabel, icon: "/icon/claude.png" };
  if (lower.includes("gpt")) return { label: exactLabel, icon: "/icon/openai.png" };
  return { label: exactLabel, icon: null };
};

export default function RecentAnalyses({ onRestore }) {
  const [data, setData] = useState([]);
  const { lang } = useTranslation();

  useEffect(() => {
    try {
      const stored = localStorage.getItem("previewers_history");
      if (stored) {
        setData(JSON.parse(stored));
      }
    } catch (e) {
      console.error("Failed to parse history", e);
    }
  }, []);

  const headerText = lang === "id" ? "Analisis Terakhir" : "Recent Analyses";
  const clearText = lang === "id" ? "Hapus Semua" : "Clear All";
  const emptyText = lang === "id" ? "Belum ada histori. Analisis video untuk melihatnya di sini." : "No history yet. Analyze a video to see it here.";

  if (!data || data.length === 0) {
    return (
      <section className="bg-background pt-4 pb-20">
        <div className="max-w-2xl mx-auto px-4 sm:px-8">
          <div className="flex items-center gap-4 mb-6">
            <h2 className="text-lg font-bold text-foreground tracking-tight">{headerText}</h2>
            <div className="h-[1px] flex-1 bg-border/50" />
          </div>
          <div className="text-sm text-muted-foreground text-center py-8 border border-dashed border-border/50 rounded-xl">
            {emptyText}
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="bg-background pt-4 pb-20">
      <div className="max-w-2xl mx-auto px-4 sm:px-8">
        <div className="flex items-center gap-4 mb-6">
          <h2 className="text-lg font-bold text-foreground tracking-tight">{headerText}</h2>
          <div className="h-[1px] flex-1 bg-border/50" />
          <Button 
            variant="ghost" 
            size="sm" 
            onClick={() => {
              localStorage.removeItem("previewers_history");
              setData([]);
            }}
            className="text-xs text-muted-foreground hover:text-destructive h-8 px-2"
          >
            {clearText}
          </Button>
        </div>

        <div className="flex flex-col gap-3">
          {data.map((item, idx) => {
            const mInfo = getModelInfo(item.model);
            let timeStr = lang === "id" ? "baru saja" : "recently";
            if (item.created_at) {
              try {
                timeStr = formatDistanceToNow(new Date(item.created_at), { 
                  addSuffix: true, 
                  locale: lang === "id" ? idLocale : enLocale 
                });
                if (lang === "id") {
                  timeStr = timeStr.replace("sekitar ", "").replace("hampir ", "").replace("kurang dari ", "");
                } else {
                  timeStr = timeStr.replace("about ", "").replace("almost ", "").replace("less than ", "");
                }
              } catch(e) {}
            }

            return (
              <Card
                key={item.id || idx}
                onClick={() => {
                  if (item.payload && onRestore) {
                    onRestore(item.payload, true);
                  } else if (!item.payload) {
                    toast.error(lang === "id" ? "Format data lama" : "Old data format", {
                      description: lang === "id" 
                        ? "Histori ini dari versi sebelumnya dan tidak memiliki data grafik lengkap untuk dibuka."
                        : "This history is from a previous version and does not contain full chart data."
                    });
                  }
                }}
                className="flex flex-row items-center p-4 border-border/50 bg-secondary/10 hover:bg-secondary/30 transition-colors cursor-pointer shadow-none rounded-xl"
              >
                <div className="flex-1 min-w-0">
                  <h3 className="text-[15px] font-bold text-foreground truncate mb-2">
                    {item.title || "Untitled Analysis"}
                  </h3>
                  <div className="flex items-center flex-wrap gap-x-2.5 gap-y-1.5 text-[12px] text-muted-foreground">
                    <div className="flex items-center gap-1.5">
                      <Clock size={13} className="text-muted-foreground/70" />
                      <span>
                        {lang === "id" ? "Dianalisis " : "Analyzed "}{timeStr}
                      </span>
                    </div>
                    <span className="text-border">•</span>
                    <div className="flex items-center gap-1.5">
                      {mInfo.icon && <img src={mInfo.icon} alt="" className="w-3.5 h-3.5 object-contain shrink-0" />}
                      <span className="font-medium text-foreground/90">{mInfo.label}</span>
                    </div>
                    <span className="text-border">•</span>
                    <div className="flex items-center gap-1.5">
                      <span className="font-semibold text-foreground">Score {item.score ? item.score.toFixed(1) : "0.0"}</span>
                    </div>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      </div>
    </section>
  );
}
