import React, { useCallback, useEffect, useRef, useState } from "react";
import { BrowserRouter, Routes, Route, useNavigate } from "react-router-dom";
import { Toaster } from "sonner";
import { toast } from "sonner";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import TopNav from "@/components/TopNav";
import InputSection from "@/components/InputSection";
import RiskScore from "@/components/RiskScore";
import RetentionChart from "@/components/RetentionChart";
import CriticalMoments from "@/components/CriticalMoments";
import RecommendationList from "@/components/RecommendationList";
import RecentAnalyses from "@/components/RecentAnalyses";
import Footer from "@/components/Footer";
import About from "@/pages/About";
import RealAudience from "@/pages/RealAudience";
import BecomeViewer from "@/pages/BecomeViewer";
import AuthCallback from "@/components/AuthCallback";
import CookieBanner from "@/components/CookieBanner";
import FeaturePopup from "@/components/FeaturePopup";
import { RotateCcw, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { getJson, postJson, BACKEND } from "@/lib/http";
import { RESULTS } from "@/constants/testIds";
import "@/App.css";

function PreViewersApp() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [result, setResult] = useState(null); // { analysis, title, method }
  const resultRef = useRef(null);
  const inputRef = useRef(null);

  // -------- Auth via React Query (avoids set-state-in-effect) ---------
  const [isProcessingAuth, setIsProcessingAuth] = useState(
    typeof window !== "undefined" && window.location.hash?.includes("session_id=")
  );

  const { data: user } = useQuery({
    queryKey: ["auth-me"],
    queryFn: async () => {
      try {
        return await getJson(`${BACKEND}/api/auth/me`);
      } catch {
        return null;
      }
    },
    enabled: !isProcessingAuth,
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

  const onResult = useCallback((payload, isRestore = false) => {
    setResult(payload);
    
    // Save to local storage for history only if it's new
    if (!isRestore) {
      try {
        const stored = localStorage.getItem("previewers_history");
      let history = stored ? JSON.parse(stored) : [];
      const newItem = {
        id: Date.now().toString(),
        title: payload.title,
        model: payload.model || payload.analysis?.model || "AI",
        score: payload.analysis?.retention_score ?? payload.analysis?.risk_score ?? payload.analysis?.score ?? 0,
        created_at: new Date().toISOString(),
        payload: payload
      };
      history = [newItem, ...history].slice(0, 50); // Keep last 50
      localStorage.setItem("previewers_history", JSON.stringify(history));
      } catch (e) {
        console.error("Failed to save history", e);
      }
    }

  }, []);

  const reset = () => {
    setResult(null);
  };

  const handleAuthenticated = (u) => {
    if (u) queryClient.setQueryData(["auth-me"], u);
    window.history.replaceState({}, "", window.location.pathname + window.location.search);
    setIsProcessingAuth(false);
  };

  if (isProcessingAuth) {
    return <AuthCallback onAuthenticated={handleAuthenticated} />;
  }

  return (
    <div className="min-h-screen bg-background text-foreground font-sans">
      <TopNav
        user={user || null}
        onLogout={handleLogout}
        onScrollTo={(target) => {
          if (target === "about") {
            navigate("/about");
            window.scrollTo(0, 0);
          } else {
            navigate("/");
            setTimeout(() => scrollTo(target), 50);
          }
        }}
      />

      <Routes>
        <Route path="/about" element={<About />} />
        <Route path="/real-audience" element={<RealAudience />} />
        <Route path="/become-viewer" element={<BecomeViewer />} />
        <Route path="/" element={
          <>
            {/* Go straight into the app — no hero, no scrolling */}
            <div ref={inputRef}>
              <InputSection
                user={user || null}
                onResult={onResult}
              />
            </div>

            <RecentAnalyses onRestore={onResult} />

            <Dialog open={!!result} onOpenChange={(open) => { if (!open) reset(); }}>
              <DialogContent showCloseButton={false} className="max-w-[95vw] md:max-w-[900px] w-full max-h-[90vh] overflow-y-auto p-0 border-border bg-background rounded-2xl sm:rounded-[32px]">
                <div className="px-5 sm:px-10 py-8 sm:py-12 space-y-6">
                  <div className="flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <h1 className="text-2xl sm:text-3xl font-bold text-foreground truncate">{result?.title}</h1>
                    </div>
                    <Button 
                      variant="ghost" 
                      size="icon" 
                      onClick={reset} 
                      className="shrink-0 rounded-full h-10 w-10 text-muted-foreground hover:text-foreground hover:bg-secondary/80 bg-secondary/30 transition-colors"
                      title="Close Analysis"
                    >
                      <X size={20} />
                    </Button>
                  </div>

                  {result && (
                    <>
                      <RiskScore analysis={result.analysis} />
                      <RetentionChart
                        data={result.analysis.retention_curve}
                        criticalMoments={result.analysis.critical_moments}
                      />
                      <CriticalMoments moments={result.analysis.critical_moments} />
                      <RecommendationList recommendations={result.analysis.recommendations} />
                    </>
                  )}
                </div>
              </DialogContent>
            </Dialog>
          </>
        } />
      </Routes>

      <Footer onScrollTo={(target) => {
          if (target === "about") {
            navigate("/about");
            window.scrollTo(0, 0);
          } else {
            navigate("/");
            setTimeout(() => scrollTo(target), 50);
          }
        }} />
      <Toaster richColors position="bottom-right" />
      <CookieBanner />
      <FeaturePopup />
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
