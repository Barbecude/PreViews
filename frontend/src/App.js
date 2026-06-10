import React, { useCallback, useEffect, useRef, useState } from "react";
import { BrowserRouter } from "react-router-dom";
import { Toaster } from "sonner";
import { toast } from "sonner";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import TopNav from "@/components/TopNav";
import InputSection from "@/components/InputSection";
import RiskScore from "@/components/RiskScore";
import SubScores from "@/components/SubScores";
import RetentionChart from "@/components/RetentionChart";
import CriticalMoments from "@/components/CriticalMoments";
import SectionScores from "@/components/SectionScores";
import RecommendationList from "@/components/RecommendationList";
import PricingSection from "@/components/PricingSection";
import Footer from "@/components/Footer";
import AuthCallback from "@/components/AuthCallback";
import { RotateCcw, Sparkles } from "lucide-react";
import { getJson, postJson, BACKEND } from "@/lib/http";
import { RESULTS } from "@/constants/testIds";
import "@/App.css";

function PreViewersApp() {
  const queryClient = useQueryClient();
  const [result, setResult] = useState(null); // { analysis, title, method }
  const resultRef = useRef(null);
  const inputRef = useRef(null);

  // -------- Auth via React Query (avoids set-state-in-effect) ---------
  const isAuthCallback =
    typeof window !== "undefined" && window.location.hash?.includes("session_id=");

  const { data: user } = useQuery({
    queryKey: ["auth-me"],
    queryFn: async () => {
      try {
        return await getJson(`${BACKEND}/api/auth/me`);
      } catch {
        return null;
      }
    },
    enabled: !isAuthCallback,
    retry: false,
    staleTime: 60_000,
  });

  const handleLogout = async () => {
    try {
      await postJson(`${BACKEND}/api/auth/logout`, {});
    } catch {
      /* ignore */
    }
    queryClient.setQueryData(["auth-me"], null);
    queryClient.invalidateQueries({ queryKey: ["youtube-profile"] });
  };

  // -------- YouTube OAuth callback handling ---------
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const ytOAuth = params.get("yt_oauth");
    if (ytOAuth) {
      // Clean up the URL
      const url = new URL(window.location);
      url.searchParams.delete("yt_oauth");
      url.searchParams.delete("reason");
      window.history.replaceState({}, "", url.pathname + url.hash);

      if (ytOAuth === "success") {
        toast.success("YouTube connected!", {
          description: "Your retention curves and CTR data are now available.",
          duration: 5000,
        });
        queryClient.invalidateQueries({ queryKey: ["youtube-profile"] });
        queryClient.invalidateQueries({ queryKey: ["auth-me"] });
      } else {
        const reason = params.get("reason") || "unknown";
        toast.error("YouTube OAuth failed", {
          description: `Could not connect your channel: ${reason}`,
          duration: 6000,
        });
      }
    }
  }, [queryClient]);

  const scrollTo = useCallback((target) => {
    if (target === "top") {
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    const el = document.getElementById(target);
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  }, []);

  const onResult = useCallback((payload) => {
    setResult(payload);
    setTimeout(() => {
      resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 100);
  }, []);

  const reset = () => {
    setResult(null);
    setTimeout(() => {
      inputRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 50);
  };

  const handleAuthenticated = (u) => {
    if (u) queryClient.setQueryData(["auth-me"], u);
    window.location.hash = "";
  };

  if (isAuthCallback) {
    return <AuthCallback onAuthenticated={handleAuthenticated} />;
  }

  return (
    <div className="min-h-screen bg-[#0f0f0f] text-[#f1f1f1]">
      <TopNav
        user={user || null}
        onLogout={handleLogout}
        onScrollTo={scrollTo}
      />

      {/* Go straight into the app — no hero, no scrolling */}
      <div ref={inputRef}>
        <InputSection
          user={user || null}
          onResult={onResult}
        />
      </div>

      {result && (
        <section ref={resultRef} className="bg-[#0f0f0f] border-t border-[#3f3f3f]">
          <div className="max-w-[900px] mx-auto px-6 sm:px-10 py-14 sm:py-20 space-y-6">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-[12px] text-[#aaaaaa] mb-1">
                  <Sparkles size={12} className="text-[#3EA6FF]" />
                  <span>Analysis result · signals: {result.method}</span>
                </div>
                <h1 className="text-2xl sm:text-3xl font-bold text-[#f1f1f1] truncate">{result.title}</h1>
              </div>
              <button
                data-testid={RESULTS.analyzeAnother}
                onClick={reset}
                className="inline-flex items-center gap-2 bg-[#282828] text-[#f1f1f1] border border-[#3f3f3f] px-3 py-1.5 rounded-[6px] text-[13px] font-bold hover:bg-[#3f3f3f] transition-colors shrink-0"
              >
                <RotateCcw size={13} />
                Analyze another
              </button>
            </div>

            <RiskScore analysis={result.analysis} />
            <SubScores analysis={result.analysis} />
            <RetentionChart
              data={result.analysis.retention_curve}
              criticalMoments={result.analysis.critical_moments}
            />
            <CriticalMoments moments={result.analysis.critical_moments} />
            <SectionScores sections={result.analysis.section_scores} />
            <RecommendationList recommendations={result.analysis.recommendations} />
          </div>
        </section>
      )}

      <PricingSection />
      <Footer />
      <Toaster richColors position="bottom-right" />
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <PreViewersApp />
    </BrowserRouter>
  );
}
