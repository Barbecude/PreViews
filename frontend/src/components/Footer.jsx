import React from "react";

export default function Footer() {
  return (
    <footer className="bg-white border-t border-[#EBEBEC]">
      <div className="max-w-[1100px] mx-auto px-6 sm:px-10 py-8 flex flex-col sm:flex-row items-center justify-between gap-3 text-[12px] text-[#9B9A97]">
        <div className="flex items-center gap-2">
          <div className="w-5 h-5 rounded-[4px] bg-[#37352F] flex items-center justify-center text-white text-[10px] font-bold">P</div>
          <span>PreViewers</span>
          <span>·</span>
          <span>Pre-upload retention predictor</span>
        </div>
        <div>
          Built with Claude Sonnet 4.5, Whisper, ffmpeg. Predictions are <i>directional estimates</i>, never guarantees.
        </div>
      </div>
    </footer>
  );
}
