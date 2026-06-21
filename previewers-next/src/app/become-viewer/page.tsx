"use client";

import React, { useState } from "react";
import { Users, MonitorPlay, Wallet, ArrowLeft, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { getJson, BACKEND } from "@/lib/http";

export default function BecomeViewer() {
  const router = useRouter();
  const [joined, setJoined] = useState(false);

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

  const handleGoogleLogin = () => {
    getJson(`${BACKEND}/api/auth/google/login`).then((data) => {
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
          <div className="w-16 h-16 bg-emerald-500/20 rounded-full flex items-center justify-center mx-auto">
            <CheckCircle2 size={32} className="text-emerald-500" />
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">Aplikasi Diterima!</h1>
          <p className="text-muted-foreground text-sm">
            Terima kasih telah mendaftar sebagai reviewer. Kami akan menghubungi Anda melalui email saat ada video baru yang sesuai dengan minat Anda.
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
            <div className="inline-flex items-center rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-sm font-medium text-emerald-500 mb-2">
              Dapatkan Penghasilan Tambahan
            </div>
            <h1 className="text-3xl md:text-4xl font-bold text-foreground leading-tight tracking-tight">
              Tonton Video.<br />
              Beri Feedback.<br />
              Dapatkan Bayaran.
            </h1>
            <p className="text-base text-muted-foreground leading-relaxed">
              Kreator YouTube membutuhkan kejujuran Anda. Tonton draf video mereka sebelum dirilis publik, tunjukkan di menit keberapa Anda merasa bosan, dan bantu mereka berkembang.
            </p>
          </div>

          <div className="space-y-6 pt-2">
            <div className="flex items-start gap-4">
              <div className="w-10 h-10 rounded-full bg-secondary flex items-center justify-center shrink-0">
                <MonitorPlay size={18} className="text-foreground" />
              </div>
              <div>
                <h4 className="font-semibold text-foreground text-sm mb-1">Tonton Seperti Biasa</h4>
                <p className="text-sm text-muted-foreground">Tidak perlu keahlian khusus. Cukup tonton videonya seperti Anda menonton YouTube di waktu luang.</p>
              </div>
            </div>
            <div className="flex items-start gap-4">
              <div className="w-10 h-10 rounded-full bg-secondary flex items-center justify-center shrink-0">
                <Users size={18} className="text-foreground" />
              </div>
              <div>
                <h4 className="font-semibold text-foreground text-sm mb-1">Beri Reaksi Jujur</h4>
                <p className="text-sm text-muted-foreground">Tekan tombol saat Anda merasa bosan atau ingin skip. Kejujuran Anda adalah data berharga bagi kreator.</p>
              </div>
            </div>
            <div className="flex items-start gap-4">
              <div className="w-10 h-10 rounded-full bg-emerald-500/10 flex items-center justify-center shrink-0">
                <Wallet size={18} className="text-emerald-500" />
              </div>
              <div>
                <h4 className="font-semibold text-foreground text-sm mb-1">Dapatkan Kompensasi</h4>
                <p className="text-sm text-muted-foreground">Setiap sesi review yang diselesaikan akan memberikan poin yang bisa ditukar dengan saldo e-wallet.</p>
              </div>
            </div>
          </div>
        </div>

        <div>
          <div className="bg-card text-card-foreground border border-border rounded-xl p-6 shadow-sm">
            <div className="mb-6">
              <h3 className="text-lg font-semibold leading-none tracking-tight">Daftar Menjadi Reviewer</h3>
              <p className="text-sm text-muted-foreground mt-1.5">Kami sedang mencari penonton dari berbagai latar belakang minat.</p>
            </div>

            <form onSubmit={handleJoin} className="space-y-4">
              <div className="space-y-2">
                <label className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70">Topik Tontonan Favorit (Bisa lebih dari 1)</label>
                <Input placeholder="Misal: Gaming, Teknologi, Memasak, Otomotif" disabled={!user} />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70">Rata-rata Menonton YouTube / Hari</label>
                <Input placeholder="Misal: 2-3 Jam" disabled={!user} />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70">Umur</label>
                <Input type="number" placeholder="Misal: 24" disabled={!user} />
              </div>

              <div className="pt-4">
                {!user ? (
                  <Button type="button" variant="outline" onClick={handleGoogleLogin} className="w-full font-semibold">
                    <img src="/icon/google.png" alt="Google" className="w-4 h-4 mr-2 object-contain" />
                    Login with Google to Apply
                  </Button>
                ) : (
                  <Button type="submit" className="w-full">
                    Kirim Aplikasi
                  </Button>
                )}
              </div>
              <p className="text-xs text-center text-muted-foreground mt-4">
                Kami akan menyesuaikan profil Anda dengan kebutuhan target audiens kreator.
              </p>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
