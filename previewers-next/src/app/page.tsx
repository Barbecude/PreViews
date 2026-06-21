"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import InputSection from "@/components/InputSection";
import RiskScore from "@/components/RiskScore";
import RetentionChart from "@/components/RetentionChart";
import CriticalMoments from "@/components/CriticalMoments";
import RecommendationList from "@/components/RecommendationList";
import RecentAnalyses from "@/components/RecentAnalyses";
import InteractiveVideoPlayer from "@/components/InteractiveVideoPlayer";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { getJson, BACKEND } from "@/lib/http";
import "@/app/App.css";

const MOCK_ANALYSIS_MODE_B: any = {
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

export default function Home() {
  const [result, setResult] = useState<any>(null);
  const inputRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  const handleSeek = (time: number) => {
    if (videoRef.current) {
      videoRef.current.currentTime = time;
      videoRef.current.play().catch(() => {});
    }
  };

  const { data: user } = useQuery({
    queryKey: ["auth-me"],
    queryFn: async () => {
      try {
        return await getJson(`${BACKEND}/api/auth/me`);
      } catch {
        return null;
      }
    },
    retry: false,
    staleTime: 60_000,
  });

  const onResult = useCallback((payload: any, isRestore = false) => {
    // Backward compatibility for old history items
    if (isRestore && !payload.analysis && (payload.retention_curve || payload.critical_moments)) {
      payload = {
        analysis: payload,
        title: payload.title || "Restored Analysis",
        model: payload.model || "AI",
      };
    }
    setResult(payload);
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
        history = [newItem, ...history].slice(0, 50);
        localStorage.setItem("previewers_history", JSON.stringify(history));
      } catch (e) {
        console.error("Failed to save history", e);
      }
    }
  }, []);

  const reset = () => setResult(null);

  const [modeBOpen, setModeBOpen] = useState(false);

  useEffect(() => {
    let arrowUpPressed = false;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowUp') arrowUpPressed = true;
      if (arrowUpPressed && e.key.toLowerCase() === 'u') {
        e.preventDefault();
        setModeBOpen(true);
      }
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'ArrowUp') arrowUpPressed = false;
    };
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, []);

  return (
    <>
      <div ref={inputRef}>
        <InputSection user={user || null} onResult={onResult} />
      </div>

      <RecentAnalyses onRestore={onResult} />

      <Dialog open={!!result} onOpenChange={(open) => { if (!open) reset(); }}>
        <DialogContent showCloseButton={false} className={`max-w-[95vw] w-full max-h-[90vh] overflow-y-auto p-0 border-border bg-background rounded-2xl sm:rounded-[32px] ${result?.videoFile ? 'lg:max-w-[1200px] xl:max-w-[1400px]' : 'md:max-w-[900px]'}`}>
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
                
                {result.videoFile ? (
                  <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 items-start">
                    <div className="w-full lg:col-span-3 sticky top-0 z-10">
                      <InteractiveVideoPlayer 
                        videoFile={result.videoFile} 
                        criticalMoments={result.analysis.critical_moments} 
                        videoRef={videoRef}
                      />
                    </div>
                    <div className="w-full lg:col-span-1">
                      <CriticalMoments moments={result.analysis.critical_moments} onSeek={handleSeek} />
                    </div>
                  </div>
                ) : (
                  <>
                    <RetentionChart
                      data={result.analysis.retention_curve}
                      criticalMoments={result.analysis.critical_moments}
                    />
                    <CriticalMoments moments={result.analysis.critical_moments} onSeek={() => {}} />
                  </>
                )}
                
                <RecommendationList recommendations={result.analysis.recommendations} />
              </>
            )}
          </div>
        </DialogContent>
      </Dialog>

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
            <CriticalMoments moments={MOCK_ANALYSIS_MODE_B.critical_moments} onSeek={() => {}} />
            <RecommendationList recommendations={MOCK_ANALYSIS_MODE_B.recommendations} />
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
