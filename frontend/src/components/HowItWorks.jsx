import React from "react";
import { CheckCircle2, AlertCircle, Wand2 } from "lucide-react";

export default function HowItWorks() {
  return (
    <section className="bg-[#FAFAF9] border-y border-[#EBEBEC]">
      <div className="max-w-[1100px] mx-auto px-6 sm:px-10 py-14 sm:py-20">
        <div className="text-center mb-10">
          <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-white border border-[#E9E9E7] text-[12px] text-[#787774]">
            How it works
          </div>
          <h2 className="text-3xl sm:text-4xl font-bold text-[#37352F] tracking-tight mt-3">
            Four ways in. One honest answer.
          </h2>
          <p className="text-[15px] text-[#787774] mt-3 max-w-[640px] mx-auto leading-relaxed">
            We don&apos;t claim to predict the exact number. We predict the <b>risk</b> — where viewers will likely leave, why, and what to change.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-white border border-[#E9E9E7] rounded-[8px] p-5">
            <div className="w-8 h-8 rounded-[6px] bg-[#F7F7F5] flex items-center justify-center mb-3">
              <Wand2 size={16} className="text-[#37352F]" />
            </div>
            <div className="text-[15px] font-semibold text-[#37352F]">1. Feed it your video</div>
            <div className="text-[13px] text-[#787774] mt-1.5 leading-relaxed">
              Paste a script, upload a video, drop your editor project file, or connect a YouTube channel for personalized predictions.
            </div>
          </div>

          <div className="bg-white border border-[#E9E9E7] rounded-[8px] p-5">
            <div className="w-8 h-8 rounded-[6px] bg-[#F7F7F5] flex items-center justify-center mb-3">
              <AlertCircle size={16} className="text-[#37352F]" />
            </div>
            <div className="text-[15px] font-semibold text-[#37352F]">2. Get a Risk Score</div>
            <div className="text-[13px] text-[#787774] mt-1.5 leading-relaxed">
              0-10 risk rating with hook, pacing, curiosity, and boredom sub-scores. Every flag carries a timestamp and an explanation.
            </div>
          </div>

          <div className="bg-white border border-[#E9E9E7] rounded-[8px] p-5">
            <div className="w-8 h-8 rounded-[6px] bg-[#F7F7F5] flex items-center justify-center mb-3">
              <CheckCircle2 size={16} className="text-[#37352F]" />
            </div>
            <div className="text-[15px] font-semibold text-[#37352F]">3. Fix before upload</div>
            <div className="text-[13px] text-[#787774] mt-1.5 leading-relaxed">
              Get specific edits: &quot;Cut the 0:14 backstory&quot;, &quot;Re-record hook tighter&quot;, &quot;Move payoff to 1:50&quot;. Then ship.
            </div>
          </div>
        </div>

        <div className="mt-8 bg-white border border-[#E9E9E7] rounded-[8px] p-5 text-[13px] text-[#787774] leading-relaxed">
          <b className="text-[#37352F]">A note on honesty.</b> Real retention is shaped by thumbnail, title, niche, subscriber loyalty, trending topic, editing, audio, and the script itself. We can&apos;t see your thumbnail or audience — so we never claim a precise retention percentage. The curve we show is a <b>directional estimate</b>. The Risk Score and the timestamped fixes are where the real value lives.
        </div>
      </div>
    </section>
  );
}
