import React from "react";
import { Sparkles, LogOut } from "lucide-react";
import { NAV } from "@/constants/testIds";

export default function TopNav({ user, onLogin, onLogout, onScrollTo }) {
  return (
    <nav className="sticky top-0 z-40 bg-white/85 backdrop-blur border-b border-[#EBEBEC]">
      <div className="max-w-[1100px] mx-auto px-6 sm:px-10 h-14 flex items-center justify-between">
        <button
          data-testid={NAV.logo}
          onClick={() => onScrollTo?.("top")}
          className="flex items-center gap-2"
        >
          <div className="w-6 h-6 rounded-[5px] bg-[#37352F] flex items-center justify-center text-white text-[11px] font-bold">P</div>
          <span className="text-[15px] font-semibold text-[#37352F] tracking-tight">PreViewers</span>
        </button>

        <div className="hidden sm:flex items-center gap-1">
          <button onClick={() => onScrollTo?.("how")} className="text-[13px] text-[#787774] hover:text-[#37352F] px-3 py-1.5 rounded-[6px] hover:bg-[#F7F7F5]">How it works</button>
          <button onClick={() => onScrollTo?.("analyze")} className="text-[13px] text-[#787774] hover:text-[#37352F] px-3 py-1.5 rounded-[6px] hover:bg-[#F7F7F5]">Analyze</button>
          <button data-testid={NAV.pricingLink} onClick={() => onScrollTo?.("pricing")} className="text-[13px] text-[#787774] hover:text-[#37352F] px-3 py-1.5 rounded-[6px] hover:bg-[#F7F7F5]">Pricing</button>
        </div>

        <div className="flex items-center gap-2">
          {user ? (
            <>
              <div className="hidden sm:flex items-center gap-2 pr-1">
                {user.picture && (
                  <img
                    data-testid={NAV.userAvatar}
                    src={user.picture}
                    alt=""
                    className="w-7 h-7 rounded-full"
                    referrerPolicy="no-referrer"
                  />
                )}
                <span className="text-[13px] text-[#37352F] max-w-[140px] truncate">{user.name || user.email}</span>
              </div>
              <button
                data-testid={NAV.logoutButton}
                onClick={onLogout}
                className="inline-flex items-center gap-1 text-[13px] text-[#787774] hover:text-[#37352F] px-2.5 py-1.5 rounded-[6px] hover:bg-[#F7F7F5]"
              >
                <LogOut size={14} />
                <span className="hidden sm:inline">Sign out</span>
              </button>
            </>
          ) : (
            <button
              data-testid={NAV.loginButton}
              onClick={onLogin}
              className="inline-flex items-center gap-2 bg-[#37352F] text-white px-3.5 py-1.5 rounded-[6px] text-[13px] font-medium hover:bg-[#2F2D2A] transition-colors"
            >
              <Sparkles size={13} />
              Sign in with Google
            </button>
          )}
        </div>
      </div>
    </nav>
  );
}
