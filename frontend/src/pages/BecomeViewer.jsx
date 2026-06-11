import React from "react";
import { useQuery } from "@tanstack/react-query";
import { getJson, BACKEND } from "@/lib/http";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, PlayCircle } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function BecomeViewer() {
  const navigate = useNavigate();

  const { data: user, isLoading: isAuthLoading } = useQuery({
    queryKey: ["auth-me"],
    queryFn: async () => {
      try {
        const data = await getJson(`${BACKEND}/api/auth/me`);
        if (!data) return null;
        return data;
      } catch {
        return null;
      }
    },
    retry: false,
    staleTime: 60_000,
  });

  const handleLogin = () => {
    getJson(`${BACKEND}/api/auth/google/login`).then((res) => {
      if (res.auth_url) window.location.href = res.auth_url;
    });
  };

  const { data: videosData, isLoading: isVideosLoading } = useQuery({
    queryKey: ["viewer-videos"],
    queryFn: async () => {
      return await getJson(`${BACKEND}/api/viewer/videos`);
    },
    enabled: !!user,
  });

  if (isAuthLoading) {
    return <div className="min-h-screen bg-background flex items-center justify-center text-muted-foreground">Memuat...</div>;
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-background">
        <nav className="border-b border-border bg-background/50 backdrop-blur-xl sticky top-0 z-10">
          <div className="max-w-[1200px] mx-auto px-6 h-14 flex items-center">
            <Button variant="ghost" size="sm" onClick={() => navigate("/")} className="-ml-3 text-muted-foreground hover:text-foreground">
              <ArrowLeft size={16} className="mr-2" />
              Kembali
            </Button>
            <span className="ml-auto text-sm font-medium">Become a Viewer</span>
          </div>
        </nav>
        <div className="max-w-4xl mx-auto px-6 py-20 text-center animate-in fade-in slide-in-from-bottom-4 duration-700">
          <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight mb-6">Bantu Kreator, Dapatkan Benefit</h1>
          <p className="text-lg text-muted-foreground mb-12 max-w-2xl mx-auto">
            Sebagai penonton, tugasmu sangat mudah: cukup tonton video sebelum di-publish dan berikan respons jujur. Feedback organik darimu akan membantu kreator memperbaiki retensi mereka, dan kamu bisa mendapatkan berbagai benefit eksklusif!
          </p>
          <div className="grid sm:grid-cols-3 gap-6 text-left mb-12">
            <div className="p-6 rounded-2xl bg-secondary/30 border border-border/50">
              <h3 className="font-bold text-lg mb-2 text-foreground">Tonton Dulu</h3>
              <p className="text-sm text-muted-foreground leading-relaxed">Jadilah yang pertama menonton konten eksklusif sebelum rilis ke publik.</p>
            </div>
            <div className="p-6 rounded-2xl bg-secondary/30 border border-border/50">
              <h3 className="font-bold text-lg mb-2 text-foreground">Beri Feedback</h3>
              <p className="text-sm text-muted-foreground leading-relaxed">Sistem kami akan merekam retensimu secara otomatis tanpa ribet.</p>
            </div>
            <div className="p-6 rounded-2xl bg-secondary/30 border border-border/50">
              <h3 className="font-bold text-lg mb-2 text-foreground">Dapat Benefit</h3>
              <p className="text-sm text-muted-foreground leading-relaxed">Raih reward menarik dan akses eksklusif dari kreator favoritmu.</p>
            </div>
          </div>
          <Button size="lg" className="rounded-full px-8 font-bold" onClick={handleLogin}>
            Login dengan Google untuk Mulai
          </Button>
        </div>
      </div>
    );
  }

  const videos = videosData?.items || [];

  return (
    <div className="min-h-screen bg-background">
      <nav className="border-b border-border bg-background sticky top-0 z-10">
        <div className="max-w-[1200px] mx-auto px-6 h-14 flex items-center">
          <Button variant="ghost" size="sm" onClick={() => navigate("/")} className="-ml-3 text-muted-foreground hover:text-foreground">
            <ArrowLeft size={16} className="mr-2" />
            Kembali
          </Button>
          <span className="ml-auto text-sm font-medium">Become a Viewer</span>
        </div>
      </nav>

      <div className="max-w-[1200px] mx-auto px-6 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold tracking-tight mb-2">Penilaian Video</h1>
          <p className="text-muted-foreground">Pilih dan tonton video yang telah dibagikan kreator lain untuk memberikan feedback organik.</p>
        </div>

        {isVideosLoading ? (
          <div className="flex items-center justify-center py-20 text-muted-foreground">Memuat daftar video...</div>
        ) : videos.length === 0 ? (
          <div className="flex items-center justify-center py-20 text-muted-foreground">Belum ada video yang tersedia.</div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
            {videos.map((item, idx) => (
              <div key={idx} className="group cursor-pointer">
                <div className="relative aspect-video rounded-xl overflow-hidden bg-secondary mb-3 border border-border/50 group-hover:border-border transition-colors">
                  {item.video.thumbnail ? (
                    <img src={item.video.thumbnail} alt={item.video.title} className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-muted-foreground">No Thumbnail</div>
                  )}
                  <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                    <PlayCircle size={48} className="text-white" />
                  </div>
                  {item.video.duration_seconds && (
                    <div className="absolute bottom-2 right-2 bg-black/80 px-1.5 py-0.5 rounded text-[10px] font-medium text-white">
                      {Math.floor(item.video.duration_seconds / 60)}:{(item.video.duration_seconds % 60).toString().padStart(2, '0')}
                    </div>
                  )}
                </div>
                <div className="flex gap-3">
                  <img src={item.channel.thumbnail || "/icon/youtube.png"} alt={item.channel.title} className="w-9 h-9 rounded-full object-cover shrink-0" />
                  <div className="overflow-hidden">
                    <h3 className="text-sm font-semibold text-foreground line-clamp-2 leading-tight mb-1 group-hover:text-primary transition-colors">
                      {item.video.title || "Untitled Video"}
                    </h3>
                    <p className="text-xs text-muted-foreground line-clamp-1">{item.channel.title}</p>
                    <p className="text-[11px] text-muted-foreground mt-0.5">
                      {item.video.view_count ? item.video.view_count.toLocaleString() + " views" : "No views"}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
