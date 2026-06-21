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
import { RotateCcw, Sparkles, X, Database } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { getJson, postJson, BACKEND } from "@/lib/http";
import { RESULTS } from "@/constants/testIds";
import "@/App.css";

const MOCK_ANALYSIS_MODE_A = {
  retention_score: 7.5,
  retention_curve: [
    { time_seconds: 0, retention_percent: 100 },
    { time_seconds: 15, retention_percent: 85 },
    { time_seconds: 30, retention_percent: 80 },
    { time_seconds: 60, retention_percent: 75 },
    { time_seconds: 90, retention_percent: 70 },
    { time_seconds: 120, retention_percent: 65 },
    { time_seconds: 150, retention_percent: 60 },
  ],
  critical_moments: [
    { timestamp_seconds: 15, severity: "medium", description: "Penurunan penonton pada awal video." }
  ],
  recommendations: [
    { type: "pacing", title: "Percepat Intro", description: "Video Anda terasa lambat di awal. Usahakan langsung masuk ke topik pembahasan sebelum detik ke-15 agar penonton tidak kabur." }
  ]
};

const MOCK_ANALYSIS_MODE_B = {
  retention_score: 4.5,
  summary_paragraph: "Video ini memiliki Hook awal yang kuat karena ada adegan anda tertabrak warga lokal di Jepang lalu layar tiba-tiba hitam yang bisa memicu rasa penasaran penonton. Namun, prediksi retensi menurun tajam di pertengahan karena lambatnya pacing (belum berangkat setelah beberapa menit) dan kurangnya momen spesial yang biasanya selalu Anda hadirkan di vlog travel luar negeri anda berdasarkan data channel anda",
  retention_curve: [
    { time_seconds: 0, retention_percent: 100 },
    { time_seconds: 30, retention_percent: 90 },
    { time_seconds: 120, retention_percent: 85 }, // 2:00
    { time_seconds: 225, retention_percent: 70 }, // 3:45
    { time_seconds: 310, retention_percent: 68 }, // 5:10
    { time_seconds: 450, retention_percent: 50 }, // 7:30
    { time_seconds: 555, retention_percent: 48 }, // 9:15
    { time_seconds: 700, retention_percent: 40 }, // 11:40
    { time_seconds: 800, retention_percent: 38 }, // 13:20
    { time_seconds: 905, retention_percent: 30 }, // 15:05
    { time_seconds: 1110, retention_percent: 28 }, // 18:30
    { time_seconds: 1245, retention_percent: 22 }, // 20:45
    { time_seconds: 1330, retention_percent: 20 }, // 22:10
    { time_seconds: 1440, retention_percent: 15 }, // 24:00
    { time_seconds: 1500, retention_percent: 14 }  // 25:00
  ],
  critical_moments: [
    { timestamp_seconds: 30, severity: "medium", description: "Hook bagus, tapi setelahnya Anda langsung kembali melakukan rutinitas biasa yang lambat." },
    { timestamp_seconds: 120, severity: "high", description: "Audience drop-off: Penonton bosan karena Anda menghabiskan 2 menit hanya untuk packing barang di kamar." },
    { timestamp_seconds: 225, severity: "high", description: "Belum berangkat juga! Penonton frustrasi dan banyak yang melakukan skip." },
    { timestamp_seconds: 310, severity: "medium", description: "Tiba di bandara, tapi scene check-in terlalu lama tanpa ada narasi yang menarik." },
    { timestamp_seconds: 450, severity: "high", description: "Scene di dalam pesawat terlalu gelap dan datar, tidak sesuai standar sinematografi vlog Anda biasanya." },
    { timestamp_seconds: 555, severity: "medium", description: "Anda merekam diri tertidur terlalu lama. Tidak ada value bagi penonton." },
    { timestamp_seconds: 700, severity: "high", description: "Tiba di Jepang, tapi Anda malah menghabiskan durasi untuk komplain soal antrean bandara." },
    { timestamp_seconds: 800, severity: "medium", description: "Membeli tiket kereta. Audiens Anda mencari eksplorasi budaya, bukan tutorial dasar." },
    { timestamp_seconds: 905, severity: "high", description: "Jalan-jalan di stasiun terasa sangat repetitif. Kehilangan momentum eksplorasi." },
    { timestamp_seconds: 1110, severity: "medium", description: "Masuk ke minimarket, tapi reaksi Anda datar, sangat berbeda dari antusiasme Anda di vlog sebelumnya." },
    { timestamp_seconds: 1245, severity: "high", description: "Perjalanan sepi menuju hotel yang tidak dipotong. Drop-off massal terjadi di sini." },
    { timestamp_seconds: 1330, severity: "medium", description: "Room tour hotel yang terlalu panjang untuk fasilitas kamar yang biasa saja." },
    { timestamp_seconds: 1440, severity: "high", description: "Closing lambat tanpa teaser untuk hari esok." }
  ],
  recommendations: [
    { type: "pacing", impact: "high", title: "Perbaiki Pacing Keberangkatan", description: "Sistem mendeteksi Hook awal Anda bagus karena memancing rasa penasaran, tapi di menit 3:45 Anda belum berangkat juga. Perbaiki ini dengan memberitahu penonton kapan Anda akan berangkat atau potong adegan packing agar langsung lompat ke bandara." },
    { type: "content", impact: "high", title: "Hadirkan Elemen Spesial Khas Channel Anda", description: "Vlog Anda terlalu datar dan tidak ada yang spesial. Berdasarkan data channel Anda, Anda biasanya pergi ke luar negeri dan menemukan hal unik di sana. Buat agar penonton tahu kenapa mereka harus menonton eksplorasi Anda di Jepang kali ini dibandingkan vlog Jepang milik orang lain." },
    { type: "visuals", impact: "medium", title: "Kembalikan B-Roll Sinematik", description: "Kualitas visual di menit ke-15 (berjalan di stasiun) sangat repetitif. Di video luar negeri Anda yang sukses, Anda sering menyisipkan B-Roll sinematik. Kembalikan elemen visual tersebut." },
    { type: "engagement", impact: "medium", title: "Kurangi Adegan Administratif", description: "Menit 13:20 menunjukkan Anda membeli tiket kereta. Audiens setia Anda mencari hiburan eksplorasi, bukan tutorial. Singkirkan adegan-adegan birokrasi membosankan ini kecuali ada kejadian lucu." },
    { type: "structure", impact: "high", title: "Buat Teaser Penutup (Cliffhanger)", description: "Di akhir video (24:00), Anda menutupnya dengan sangat standar. Berikan cuplikan (teaser) kejadian seru di Hari Ke-2 (misal: mencoba makanan unik di Osaka) agar mereka menantikan video berikutnya." }
  ]
};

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

  const { data: ytProfileData } = useQuery({
    queryKey: ["youtube-profile"],
    queryFn: async () => {
      try {
        const data = await getJson(`${BACKEND}/api/youtube/profile`);
        return data?.connected ? data : null;
      } catch {
        return null;
      }
    },
    enabled: !!user,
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

  // -------- Mode B Shortcut (Arrow Up + U) ---------
  const [modeBOpen, setModeBOpen] = useState(false);

  useEffect(() => {
    let arrowUpPressed = false;

    const handleKeyDown = (e) => {
      if (e.key === 'ArrowUp') {
        arrowUpPressed = true;
      }

      if (arrowUpPressed && e.key.toLowerCase() === 'u') {
        e.preventDefault();
        setModeBOpen(true);
      }
    };

    const handleKeyUp = (e) => {
      if (e.key === 'ArrowUp') {
        arrowUpPressed = false;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, []);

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

            {/* Original Result Dialog */}
            <Dialog open={!!result} onOpenChange={(open) => { if (!open) reset(); }}>
              <DialogContent showCloseButton={false} className="max-w-[95vw] md:max-w-[900px] w-full max-h-[90vh] overflow-y-auto p-0 border-border bg-background rounded-2xl sm:rounded-[32px]">
                <div className="px-5 sm:px-10 py-8 sm:py-12 space-y-6">
                  <div className="flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <h1 className="text-2xl sm:text-3xl font-bold text-foreground truncate">Predicted viewer retention</h1>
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
                      <RiskScore analysis={result.analysis} title={result?.title} />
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

            {/* Mode B Result Dialog (Fake Data via Shortcut) */}
            <Dialog open={modeBOpen} onOpenChange={setModeBOpen}>
              <DialogContent showCloseButton={false} className="max-w-[95vw] md:max-w-[900px] w-full max-h-[90vh] overflow-y-auto p-0 border-border bg-background rounded-2xl sm:rounded-[32px]">
                <div className="px-5 sm:px-10 py-8 sm:py-12 space-y-6">
                  <div className="flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <h1 className="text-2xl sm:text-3xl font-bold text-foreground truncate">
                        Hasil prediksi retensi penonton
                      </h1>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => setModeBOpen(false)}
                      className="shrink-0 rounded-full h-10 w-10 text-muted-foreground hover:text-foreground hover:bg-secondary/80 bg-secondary/30 transition-colors"
                      title="Close Analysis"
                    >
                      <X size={20} />
                    </Button>
                  </div>

                  <RiskScore analysis={MOCK_ANALYSIS_MODE_B} title="Aku pertama kali ke Jepang dan inilah rasanya" />
                  <RetentionChart
                    data={MOCK_ANALYSIS_MODE_B.retention_curve}
                    criticalMoments={MOCK_ANALYSIS_MODE_B.critical_moments}
                  />
                  <CriticalMoments moments={MOCK_ANALYSIS_MODE_B.critical_moments} />
                  <RecommendationList recommendations={MOCK_ANALYSIS_MODE_B.recommendations} />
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
