import React from "react";

export default function Footer() {
  return (
    <footer className="bg-[#0f0f0f] border-t border-[#3f3f3f]">
      <div className="max-w-[1100px] mx-auto px-6 sm:px-10 py-8 flex flex-col sm:flex-row items-center justify-between gap-3 text-[12px] text-[#aaaaaa]">
        <div className="flex items-center gap-2">
          <div className="w-5 h-5 rounded-[4px] bg-[#f1f1f1] flex items-center justify-center text-[#0f0f0f] text-[10px] font-bold">P</div>
          <span>PreViewers</span>
          <span>·</span>
          <span>Pre-upload retention predictor</span>
        </div>
        <div>
          Built with Claude Sonnet 4.5, Whisper, ffmpeg. Predictions are <i className="text-[#f1f1f1]">directional estimates</i>, never guarantees.
        </div>
      </div>
    </footer>
  );
}
