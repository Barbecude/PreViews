import React, { useCallback, useRef, useState } from "react";
import { BrowserRouter } from "react-router-dom";
import { Toaster } from "sonner";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import TopNav from "@/components/TopNav";
import Hero from "@/components/Hero";
import HowItWorks from "@/components/HowItWorks";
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
import { getJson, postJson } from "@/lib/http";
import { RESULTS } from "@/constants/testIds";
import "@/App.css";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;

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
        return await getJson(`${BACKEND_URL}/api/auth/me`);
      } catch {
        return null;
      }
    },
    enabled: !isAuthCallback,
    retry: false,
    staleTime: 60_000,
  });

  const handleLogin = () => {
    // REMINDER: DO NOT HARDCODE THE URL, OR ADD ANY FALLBACKS OR REDIRECT URLS, THIS BREAKS THE AUTH
    const redirectUrl = window.location.origin + "/";
    window.location.href = `https://auth.emergentagent.com/?redirect=${encodeURIComponent(redirectUrl)}`;
  };

  const handleLogout = async () => {
    try {
      await postJson(`${BACKEND_URL}/api/auth/logout`, {});
    } catch {
      /* ignore */
    }
    queryClient.setQueryData(["auth-me"], null);
    queryClient.invalidateQueries({ queryKey: ["youtube-profile"] });
  };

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
    <div className="min-h-screen bg-white">
      <TopNav
        user={user || null}
        onLogin={handleLogin}
        onLogout={handleLogout}
        onScrollTo={scrollTo}
      />

      <Hero onPrimary={() => scrollTo("analyze")} />

      <div id="how">
        <HowItWorks />
      </div>

      <div ref={inputRef}>
        <InputSection
          user={user || null}
          onResult={onResult}
          onRequireLogin={handleLogin}
        />
      </div>

      {result && (
        <section ref={resultRef} className="bg-white border-t border-[#EBEBEC]">
          <div className="max-w-[900px] mx-auto px-6 sm:px-10 py-14 sm:py-20 space-y-6">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-[12px] text-[#9B9A97] mb-1">
                  <Sparkles size={12} />
                  <span>Analysis result · method: {result.method}</span>
                </div>
                <h1 className="text-2xl sm:text-3xl font-bold text-[#37352F] truncate">{result.title}</h1>
              </div>
              <button
                data-testid={RESULTS.analyzeAnother}
                onClick={reset}
                className="inline-flex items-center gap-2 bg-[#37352F] text-white px-3 py-1.5 rounded-[6px] text-[13px] font-medium hover:bg-[#2F2D2A] transition-colors shrink-0"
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
