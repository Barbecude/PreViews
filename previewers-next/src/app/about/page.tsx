"use client";
import React from "react";
import { ArrowRight, Play, Zap, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useTranslation } from "@/hooks/useTranslation";

export default function About() {
  const { lang } = useTranslation();

  if (lang === 'id') {
    return (
      <div className="max-w-3xl mx-auto px-6 sm:px-10 py-16 sm:py-24 animate-in fade-in duration-500">
        <div className="mb-12">
          <h1 className="text-3xl sm:text-4xl font-bold text-foreground mb-4 tracking-tight leading-tight">
            Tentang previewers.ai
          </h1>
          <p className="text-lg text-muted-foreground leading-relaxed">
            Alat untuk membantu kreator YouTube memahami di mana penonton mungkin berhenti menonton — sebelum video diterbitkan.
          </p>
        </div>

        <div className="space-y-12">
          <section>
            <h2 className="text-xl font-bold text-foreground mb-4 flex items-center gap-2">
              <Play className="text-primary" size={20} />
              Kenapa Retensi Itu Penting
            </h2>
            <div className="prose prose-invert text-muted-foreground leading-relaxed">
              <p>
                Di YouTube, durasi tonton adalah salah satu sinyal terkuat yang digunakan platform untuk menentukan siapa yang akan melihat videomu selanjutnya. Penurunan yang cukup tajam di 30 detik pertama bisa berarti lebih sedikit rekomendasi, jangkauan yang lebih sempit, dan pertumbuhan yang lambat.
              </p>
              <p className="mt-4">
                Masalahnya: kebanyakan kreator baru tahu tingkat retensi mereka setelah video sudah tayang — dan pada saat itu, sulit untuk mengubah apa pun. Previewers memberimu kesempatan untuk melihat ini lebih awal. Masukkan skrip atau draf videomu, dan model kami akan memberikan gambaran di mana penonton kemungkinan mulai kehilangan perhatian — beserta alasannya. Bukan prediksi sempurna, tapi sinyal yang cukup berguna sebelum kamu memutuskan untuk publish.
              </p>
            </div>
          </section>

          <section>
            <h2 className="text-xl font-bold text-foreground mb-4 flex items-center gap-2">
              <Zap className="text-[#f59e0b]" size={20} />
              Cara Pakainya
            </h2>
            <ul className="space-y-4 text-muted-foreground">
              <li className="flex items-start gap-3">
                <div className="flex-shrink-0 w-6 h-6 rounded-full bg-secondary flex items-center justify-center text-xs font-bold text-foreground mt-0.5">1</div>
                <div>
                  <strong className="text-foreground block mb-1">Unggah draf atau skripmu</strong>
                  Masukkan file video atau tempel draf skripmu. Tidak perlu rapi — bahkan draf paling awal pun bisa dianalisis alurnya.
                </div>
              </li>
              <li className="flex items-start gap-3">
                <div className="flex-shrink-0 w-6 h-6 rounded-full bg-secondary flex items-center justify-center text-xs font-bold text-foreground mt-0.5">2</div>
                <div>
                  <strong className="text-foreground block mb-1">Lihat skor risikonya</strong>
                  Kami menyoroti segmen dengan kemungkinan penurunan keterlibatan tertinggi. Perhatikan bagian yang paling curam pada kurva retensi simulasi.
                </div>
              </li>
              <li className="flex items-start gap-3">
                <div className="flex-shrink-0 w-6 h-6 rounded-full bg-secondary flex items-center justify-center text-xs font-bold text-foreground mt-0.5">3</div>
                <div>
                  <strong className="text-foreground block mb-1">Terapkan sarannya</strong>
                  Kami menunjukkan momen spesifik yang layak untuk ditinjau ulang — transisi yang terasa lambat, hook yang menggantung, atau bagian yang mungkin perlu sedikit penyegaran.
                </div>
              </li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-bold text-foreground mb-4 flex items-center gap-2">
              <ShieldCheck className="text-emerald-500" size={20} />
              Privasi & Keamanan
            </h2>
            <p className="text-muted-foreground leading-relaxed">
              Kontenmu tetap milikmu. Kami tidak menyimpan draf videomu secara permanen, dan tidak pernah digunakan untuk melatih model publik. Analisis ini murni ada untuk membantumu membuat video yang lebih baik.
            </p>
          </section>

          <div className="pt-8 mt-8 border-t border-border">
            <Link
              href="/"
              className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-primary text-primary-foreground font-bold rounded-lg hover:opacity-90 transition-colors"
            >
              Mulai Analisis <ArrowRight size={16} />
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-6 sm:px-10 py-16 sm:py-24 animate-in fade-in duration-500">
      <div className="mb-12">
        <h1 className="text-3xl sm:text-4xl font-bold text-foreground mb-4 tracking-tight leading-tight">
          About previewers.ai
        </h1>
        <p className="text-lg text-muted-foreground leading-relaxed">
          A tool to help YouTube creators understand where viewers might disengage — before the video goes live.
        </p>
      </div>

      <div className="space-y-12">
        <section>
          <h2 className="text-xl font-bold text-foreground mb-4 flex items-center gap-2">
            <Play className="text-primary" size={20} />
            Why Retention Matters
          </h2>
          <div className="prose prose-invert text-muted-foreground leading-relaxed">
            <p>
              On YouTube, watch time is one of the strongest signals the platform uses to decide who sees your video next. A noticeable drop in the first 30 seconds often means fewer recommendations, less reach, and slower growth.
            </p>
            <p className="mt-4">
              The tricky part: most creators only find out their retention rate after publishing — at which point it's hard to do much about it. Previewers gives you a chance to look at this earlier. Run your script or rough cut through our model, and we'll give you a directional read on where viewers might tune out, and why. It's not a perfect prediction — but it's a useful signal before you commit to publishing.
            </p>
          </div>
        </section>

        <section>
          <h2 className="text-xl font-bold text-foreground mb-4 flex items-center gap-2">
            <Zap className="text-[#f59e0b]" size={20} />
            How to Use
          </h2>
          <ul className="space-y-4 text-muted-foreground">
            <li className="flex items-start gap-3">
              <div className="flex-shrink-0 w-6 h-6 rounded-full bg-secondary flex items-center justify-center text-xs font-bold text-foreground mt-0.5">1</div>
              <div>
                <strong className="text-foreground block mb-1">Upload your draft or script</strong>
                Drop in your video file or paste your script. It doesn't need to be polished — even rough drafts benefit from an early pacing check.
              </div>
            </li>
            <li className="flex items-start gap-3">
              <div className="flex-shrink-0 w-6 h-6 rounded-full bg-secondary flex items-center justify-center text-xs font-bold text-foreground mt-0.5">2</div>
              <div>
                <strong className="text-foreground block mb-1">Review the risk score</strong>
                We highlight the segments where engagement is most likely to drop. Look for the steepest parts of the simulated retention curve.
              </div>
            </li>
            <li className="flex items-start gap-3">
              <div className="flex-shrink-0 w-6 h-6 rounded-full bg-secondary flex items-center justify-center text-xs font-bold text-foreground mt-0.5">3</div>
              <div>
                <strong className="text-foreground block mb-1">Apply the suggestions</strong>
                We'll point to specific moments worth reconsidering — a slow transition, an unresolved hook, or a section that might benefit from a pattern interrupt.
              </div>
            </li>
          </ul>
        </section>

        <section>
          <h2 className="text-xl font-bold text-foreground mb-4 flex items-center gap-2">
            <ShieldCheck className="text-emerald-500" size={20} />
            Privacy & Security
          </h2>
          <p className="text-muted-foreground leading-relaxed">
            Your content stays yours. We don't store your video drafts permanently, and they're never used to train public models. The analysis exists solely to help you make a better video.
          </p>
        </section>

        <div className="pt-8 mt-8 border-t border-border">
          <Link
            href="/"
            className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-primary text-primary-foreground font-bold rounded-lg hover:opacity-90 transition-colors"
          >
            Start Analyzing <ArrowRight size={16} />
          </Link>
        </div>
      </div>
    </div>
  );
}
