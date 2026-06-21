"use client";

import React, { useState } from "react";
import { Upload, FileVideo, Image as ImageIcon, ArrowLeft, Users, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { getJson, BACKEND } from "@/lib/http";

export default function RealAudience() {
  const router = useRouter();
  const [joined, setJoined] = useState(false);
  const [viewers, setViewers] = useState(5);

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

  const ytConnected = ytProfileData || null;

  const handleGoogleLogin = () => {
    getJson(`${BACKEND}/api/auth/google/login`).then((data) => {
      if (data.auth_url) window.location.href = data.auth_url;
    });
  };

  const handleYouTubeConnect = () => {
    getJson(`${BACKEND}/api/oauth/youtube/auth`).then((data) => {
      if (data.auth_url) window.location.href = data.auth_url;
    });
  };

  const handleJoin = (e: React.FormEvent) => {
    e.preventDefault();
    setJoined(true);
  };

  if (joined) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center p-6">
        <div className="max-w-md w-full text-center space-y-6 animate-in zoom-in-95 duration-500">
          <div className="w-16 h-16 bg-secondary rounded-full flex items-center justify-center mx-auto">
            <CheckCircle2 size={32} className="text-foreground" />
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">You're on the list!</h1>
          <p className="text-muted-foreground text-sm">
            Terima kasih telah bergabung dengan waiting list Real Audience. Kami akan memberitahu Anda segera setelah fitur ini tersedia untuk diuji coba dengan penonton sungguhan!
          </p>
          <Button onClick={() => router.push("/")} variant="outline" className="mt-4">
            Kembali ke Beranda
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <nav className="border-b border-border bg-background sticky top-0 z-10">
        <div className="max-w-5xl mx-auto px-6 h-14 flex items-center">
          <Button variant="ghost" size="sm" onClick={() => router.push("/")} className="-ml-3">
            <ArrowLeft size={16} className="mr-2" />
            Kembali
          </Button>
        </div>
      </nav>

      <div className="max-w-5xl mx-auto px-6 py-12 md:py-20 grid md:grid-cols-2 gap-12 lg:gap-24 items-center">
        <div className="space-y-8">
          <div className="space-y-3">
            <h1 className="text-3xl md:text-4xl font-bold text-foreground leading-tight tracking-tight">
              Real Audience.<br />
              Real Retention.
            </h1>
            <p className="text-base text-muted-foreground leading-relaxed">
              Algoritma AI memang bagus, tapi manusia yang menentukan. Uji videomu dengan audiens sungguhan, dapatkan feedback organik, dan temukan di detik keberapa mereka bosan sebelum video rilis.
            </p>
          </div>

          <div className="space-y-4 pt-2">
            <div className="flex items-start gap-3">
              <div className="w-6 h-6 rounded-full bg-secondary flex items-center justify-center text-xs font-semibold shrink-0 mt-0.5">1</div>
              <p className="text-sm text-foreground/90">Upload draft video dan thumbnail andalanmu ke platform ini.</p>
            </div>
            <div className="flex items-start gap-3">
              <div className="w-6 h-6 rounded-full bg-secondary flex items-center justify-center text-xs font-semibold shrink-0 mt-0.5">2</div>
              <p className="text-sm text-foreground/90">Tentukan topik, dan sistem kami akan menyebarkannya ke penonton sungguhan (paid viewers) yang relevan.</p>
            </div>
            <div className="flex items-start gap-3">
              <div className="w-6 h-6 rounded-full bg-secondary flex items-center justify-center text-xs font-semibold shrink-0 mt-0.5">3</div>
              <p className="text-sm text-foreground/90">Lihat data retensi asli dan heatmap reaksi penonton.</p>
            </div>
          </div>
        </div>

        <div>
          <div className="bg-card text-card-foreground border border-border rounded-xl p-6 shadow-sm">
            <div className="mb-6">
              <h3 className="text-lg font-semibold leading-none tracking-tight">Coba Fitur Preview</h3>
              <p className="text-sm text-muted-foreground mt-1.5">Isi form di bawah untuk bergabung ke antrean rilis.</p>
            </div>

            <form onSubmit={handleJoin} className="space-y-4">
              <div className="border-2 border-dashed border-border rounded-lg p-6 flex flex-col items-center justify-center text-center bg-secondary/50">
                <FileVideo size={24} className="text-muted-foreground mb-2" />
                <span className="text-sm font-medium">Upload Draft Video</span>
                <span className="text-xs text-muted-foreground mt-1">MP4, MOV (Max 2GB)</span>
              </div>

              <div className="border-2 border-dashed border-border rounded-lg p-6 flex flex-col items-center justify-center text-center bg-secondary/50">
                <ImageIcon size={24} className="text-muted-foreground mb-2" />
                <span className="text-sm font-medium">Upload Thumbnail</span>
                <span className="text-xs text-muted-foreground mt-1">JPG, PNG (1280x720)</span>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70">Judul Video</label>
                <Input placeholder="Contoh: Misteri Hilangnya Pendaki..." disabled />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70">Kategori Topik</label>
                <Select disabled>
                  <SelectTrigger>
                    <SelectValue placeholder="Pilih topik yang relevan" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="gaming">Gaming</SelectItem>
                    <SelectItem value="education">Edukasi</SelectItem>
                    <SelectItem value="entertainment">Hiburan</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-3 pt-2">
                <label className="text-sm font-medium leading-none flex justify-between">
                  <span>Jumlah Penonton Asli</span>
                  <span className="text-muted-foreground font-normal">{viewers} Orang (Max 10)</span>
                </label>
                <Slider 
                  value={[viewers]} 
                  onValueChange={(val) => setViewers(val[0])} 
                  max={10} 
                  min={1} 
                  step={1} 
                  disabled={joined || !user}
                />
              </div>

              <div className="pt-4">
                {!user ? (
                  <Button type="button" variant="outline" onClick={handleGoogleLogin} className="w-full font-semibold">
                    <img src="/icon/google.png" alt="Google" className="w-4 h-4 mr-2 object-contain" />
                    Login with Google to Join Waitlist
                  </Button>
                ) : !ytConnected ? (
                  <Button type="button" variant="outline" onClick={handleYouTubeConnect} className="w-full font-semibold">
                    <img src="/icon/youtube.png" alt="YouTube" className="w-4 h-4 mr-2 object-contain" />
                    Connect YouTube to Continue
                  </Button>
                ) : (
                  <Button type="submit" className="w-full">
                    Join Waiting List
                  </Button>
                )}
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
