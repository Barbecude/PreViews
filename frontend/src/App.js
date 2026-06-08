import React, { useState } from "react";
import { BrowserRouter } from "react-router-dom";
import { Toaster } from "sonner";
import Sidebar from "@/components/Sidebar";
import InputPanel from "@/components/InputPanel";
import ScoreSummary from "@/components/ScoreSummary";
import RetentionChart from "@/components/RetentionChart";
import CriticalMoments from "@/components/CriticalMoments";
import SectionScores from "@/components/SectionScores";
import RecommendationList from "@/components/RecommendationList";
import HomeView from "@/components/HomeView";
import { Sparkles, RotateCcw } from "lucide-react";
import "@/App.css";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;

function PreViewersApp() {
  const [view, setView] = useState("home"); // home | analyze | result | history
  const [appState, setAppState] = useState({ status: "idle" });
  const [history, setHistory] = useState([]); // [{id,title,analysis,createdAt}]

  const goNewAnalysis = () => {
    setAppState({ status: "idle" });
    setView("analyze");
  };

  const goHome = () => {
    setAppState({ status: "idle" });
    setView("home");
  };

  const openAnalysis = (h) => {
    setAppState({ status: "success", analysis: h.analysis, title: h.title });
    setView("result");
  };

  const handleAnalyze = async ({ script, creator_context, video_length_seconds, frames, title }) => {
    if (!script || script.trim().length < 50) {
      setAppState({ status: "error", message: "Script too short. Minimum 50 characters." });
      return;
    }

    setAppState({ status: "loading", step: frames && frames.length ? "analyzing" : "analyzing" });
    setView("analyze");

    try {
      const endpoint = frames && frames.length ? "/api/analyze_with_visual" : "/api/analyze";
      const body = {
        script,
        creator_context,
        video_length_seconds,
        ...(frames && frames.length ? { frames } : {}),
      };
      const resp = await fetch(`${BACKEND_URL}${endpoint}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.detail || "Analysis failed");

      const entry = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title: title || "Untitled analysis",
        analysis: data,
        createdAt: new Date().toISOString(),
      };
      setHistory((h) => [entry, ...h]);
      setAppState({ status: "success", analysis: data, title: entry.title });
      setView("result");
    } catch (e) {
      setAppState({ status: "error", message: e.message || String(e) });
    }
  };

  return (
    <div className="min-h-screen bg-white">
      <Sidebar
        activeView={view}
        setActiveView={(v) => {
          if (v === "home") goHome();
          else if (v === "history") setView("history");
          else setView(v);
        }}
        onNewAnalysis={goNewAnalysis}
        history={history.map((h) => ({
          id: h.id,
          title: h.title,
          onOpen: () => openAnalysis(h),
        }))}
      />

      <main className="ml-[240px] min-h-screen">
        <div className="max-w-[900px] mx-auto px-8 sm:px-12 lg:px-16 py-12 sm:py-16">
          {view === "home" && (
            <HomeView onNewAnalysis={goNewAnalysis} history={history} onOpenAnalysis={openAnalysis} />
          )}

          {view === "history" && (
            <div className="fade-up">
              <h1 className="text-4xl font-bold text-[#37352F]">History</h1>
              <p className="text-[15px] text-[#787774] mt-2">
                Session-only. Your analyses stay on this device until you refresh.
              </p>
              {history.length === 0 ? (
                <div className="mt-10 border border-dashed border-[#E9E9E7] rounded-[8px] p-10 text-center text-[#9B9A97]">
                  Nothing here yet. Run an analysis to see it appear.
                </div>
              ) : (
                <div className="mt-6 border border-[#E9E9E7] rounded-[8px] overflow-hidden">
                  {history.map((h, i) => (
                    <button
                      key={h.id}
                      data-testid={`history-row-${i}`}
                      onClick={() => openAnalysis(h)}
                      className="w-full text-left flex items-center gap-3 px-4 py-3 border-b border-[#F3F3F1] last:border-b-0 hover:bg-[#FAFAF9]"
                    >
                      <div className="flex-1 min-w-0">
                        <div className="text-[14px] text-[#37352F] truncate">{h.title}</div>
                        <div className="text-[12px] text-[#787774]">
                          Score {Math.round(h.analysis.overall_score ?? 0)}/100 ·{" "}
                          {new Date(h.createdAt).toLocaleString()}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {(view === "analyze" || (view === "result" && appState.status !== "success")) && (
            <div className="fade-up">
              <InputPanel
                onAnalyze={handleAnalyze}
                isLoading={appState.status === "loading"}
                loadingStep={appState.status === "loading" ? appState.step : null}
                error={appState.status === "error" ? appState.message : null}
                onReset={() => setAppState({ status: "idle" })}
              />
            </div>
          )}

          {view === "result" && appState.status === "success" && (
            <div className="space-y-6">
              <div className="flex items-start justify-between gap-4 fade-up">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-[12px] text-[#9B9A97] mb-1">
                    <Sparkles size={12} />
                    <span>Analysis result</span>
                  </div>
                  <h1 className="text-3xl sm:text-4xl font-bold text-[#37352F] truncate">
                    {appState.title || "Untitled analysis"}
                  </h1>
                </div>
                <button
                  onClick={goNewAnalysis}
                  data-testid="result-new-button"
                  className="inline-flex items-center gap-2 bg-[#37352F] text-white px-3 py-1.5 rounded-[6px] text-[13px] font-medium hover:bg-[#2F2D2A] transition-colors shrink-0"
                >
                  <RotateCcw size={13} />
                  Analyze another
                </button>
              </div>

              <div className="fade-up fade-up-delay-1">
                <ScoreSummary analysis={appState.analysis} />
              </div>
              <div className="fade-up fade-up-delay-2">
                <RetentionChart
                  data={appState.analysis.retention_curve}
                  criticalMoments={appState.analysis.critical_moments}
                />
              </div>
              <div className="fade-up fade-up-delay-3">
                <CriticalMoments moments={appState.analysis.critical_moments} />
              </div>
              <div className="fade-up fade-up-delay-4">
                <SectionScores sections={appState.analysis.section_scores} />
              </div>
              <div className="fade-up fade-up-delay-5">
                <RecommendationList recommendations={appState.analysis.recommendations} />
              </div>
            </div>
          )}
        </div>
      </main>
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
