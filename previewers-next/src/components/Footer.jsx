import React from "react";
import Link from "next/link";
import { useTranslation } from "@/hooks/useTranslation";
import { ArrowUp } from "lucide-react";

export default function Footer({ onScrollTo }) {
  const { t } = useTranslation();
  return (
    <footer className="border-t border-border bg-background mt-auto">
      <div className="max-w-[1100px] mx-auto px-6 sm:px-10 py-8">
        <div className="flex flex-col sm:flex-row justify-between items-center gap-6">
          <div className="flex flex-col items-center sm:items-start gap-1">
            <span className="text-2xl font-bold text-foreground tracking-tight">{t('previewers_ai')}</span>
            <span className="text-sm text-muted-foreground">{t('hero_title')}</span>
          </div>

          <div className="flex items-center flex-wrap gap-6">
            <Link href="/become-viewer" className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors">
              Jadilah Penonton
            </Link>
            <button
              onClick={() => onScrollTo?.("top")}
              className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
            >
              Top
            </button>
            <button
              onClick={() => onScrollTo?.("about")}
              className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
            >
              About
            </button>
            <button
              onClick={() => onScrollTo?.("analyze")}
              className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
            >
              Analyze
            </button>
            <button
              onClick={() => onScrollTo?.("top")}
              className="flex items-center justify-center w-8 h-8 rounded-full bg-secondary text-secondary-foreground hover:bg-secondary/80 transition-colors"
              title="Back to top"
            >
              <ArrowUp size={14} />
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}
