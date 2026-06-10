import React from "react";
import { LogOut, Youtube, Check, BarChart3 } from "lucide-react";
import { NAV } from "@/constants/testIds";
import { useQuery } from "@tanstack/react-query";
import { getJson, BACKEND } from "@/lib/http";
import { toast } from "sonner";

export default function TopNav({ user, onLogout, onScrollTo }) {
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
  const ytProfile = ytConnected?.profile || null;
  const hasRealAnalytics = ytProfile?.has_real_analytics || false;

  const connectYouTubeOAuth = async () => {
    try {
      const data = await getJson(`${BACKEND}/api/oauth/youtube/auth`);
      if (data.auth_url) {
        window.location.href = data.auth_url;
      } else {
        toast.error("Failed to get auth URL");
      }
    } catch (e) {
      if (e.name === "AbortError" || e.message.includes("aborted")) {
        return; 
      }
      console.error(e);
      toast.error(e.message || "Failed to initiate YouTube connection");
    }
  };

  return (
    <nav className="sticky top-0 z-40 bg-[#0f0f0f]/95 backdrop-blur border-b border-[#3f3f3f]">
      <div className="max-w-[1100px] mx-auto px-6 sm:px-10 h-14 flex items-center justify-between">
        <button
          data-testid={NAV.logo}
          onClick={() => onScrollTo?.("top")}
          className="flex items-center gap-2"
        >
          <div className="w-6 h-6 rounded-[5px] bg-[#f1f1f1] flex items-center justify-center text-[#0f0f0f] text-[11px] font-bold">P</div>
          <span className="text-[15px] font-semibold text-[#f1f1f1] tracking-tight">PreViewers</span>
        </button>

        <div className="hidden sm:flex items-center gap-1">
          <button onClick={() => onScrollTo?.("analyze")} className="text-[13px] text-[#aaaaaa] hover:text-[#f1f1f1] px-3 py-1.5 rounded-[6px] hover:bg-[#282828] transition-colors">Analyze</button>
          <button data-testid={NAV.pricingLink} onClick={() => onScrollTo?.("pricing")} className="text-[13px] text-[#aaaaaa] hover:text-[#f1f1f1] px-3 py-1.5 rounded-[6px] hover:bg-[#282828] transition-colors">Pricing</button>
        </div>

        <div className="flex items-center gap-2 sm:gap-4">
          <div className="flex items-center gap-3">
            {!user || !ytProfile ? (
              <button
                onClick={connectYouTubeOAuth}
                className="inline-flex items-center gap-2 bg-[#282828] border border-[#3f3f3f] text-[#f1f1f1] px-3.5 py-1.5 rounded-[6px] text-[13px] font-bold hover:bg-[#3f3f3f] transition-colors"
              >
                <Youtube size={16} className="text-[#FF0000]" />
                Connect YouTube
              </button>
            ) : (
              <div className="relative group">
                <button className="flex items-center gap-2 hover:bg-[#282828] p-1 pr-3 rounded-[20px] border border-[#3f3f3f] transition-colors">
                  <div className="relative">
                    {ytProfile.thumbnail ? (
                      <img src={ytProfile.thumbnail} alt="" className="w-7 h-7 rounded-full object-cover" />
                    ) : (
                      <div className="w-7 h-7 bg-[#282828] rounded-full flex items-center justify-center text-[#aaaaaa] text-[11px]">
                        {ytProfile.title?.[0] || "Y"}
                      </div>
                    )}
                    <div className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 bg-[#4CAF50] rounded-full border-[1.5px] border-[#0f0f0f]"></div>
                  </div>
                  <span className="text-[13px] font-medium text-[#f1f1f1] max-w-[100px] truncate">
                    {ytProfile.title}
                  </span>
                </button>
                <div className="absolute top-full right-0 mt-2 w-[320px] bg-[#282828] border border-[#3f3f3f] rounded-[12px] shadow-[0_8px_30px_rgb(0,0,0,0.5)] opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all pointer-events-none group-hover:pointer-events-auto z-50">
                  <div className="p-4 border-b border-[#3f3f3f]">
                    <div className="flex items-center gap-3 mb-4">
                      <img src={ytProfile.thumbnail} alt="" className="w-12 h-12 rounded-full border border-[#3f3f3f]" />
                      <div>
                        <div className="text-[15px] font-bold text-[#f1f1f1] truncate max-w-[200px]">{ytProfile.title}</div>
                        <div className="text-[12px] text-[#aaaaaa] mt-0.5">
                          {hasRealAnalytics ? (
                            <span className="flex items-center gap-1 text-[#4CAF50]"><Check size={12}/> Analytics Connected</span>
                          ) : (
                            <span className="text-[#aaaaaa]">Public Data Only</span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Stats Grid */}
                    <div className="grid grid-cols-3 gap-2 text-center text-[12px]">
                      <div className="bg-[#1f1f1f] rounded-[6px] p-2 border border-[#3f3f3f]">
                        <div className="text-[#aaaaaa] mb-1">Subscribers</div>
                        <div className="font-bold text-[#f1f1f1]">{ytProfile.subscriber_count?.toLocaleString() || "0"}</div>
                      </div>
                      <div className="bg-[#1f1f1f] rounded-[6px] p-2 border border-[#3f3f3f]">
                        <div className="text-[#aaaaaa] mb-1">Views</div>
                        <div className="font-bold text-[#f1f1f1]">{ytProfile.total_views?.toLocaleString() || "0"}</div>
                      </div>
                      <div className="bg-[#1f1f1f] rounded-[6px] p-2 border border-[#3f3f3f]">
                        <div className="text-[#aaaaaa] mb-1">Videos</div>
                        <div className="font-bold text-[#f1f1f1]">{ytProfile.video_count?.toLocaleString() || "0"}</div>
                      </div>
                    </div>

                    <div className="mt-4 text-[11px] text-[#717171] flex justify-between items-center">
                      <span>Last Synced:</span>
                      <span>{ytProfileData?.updated_at ? new Date(ytProfileData.updated_at).toLocaleString() : 'Just now'}</span>
                    </div>
                  </div>
                  <div className="p-2">
                    <button onClick={connectYouTubeOAuth} className="w-full text-left px-3 py-2 text-[13px] text-[#aaaaaa] hover:text-[#f1f1f1] hover:bg-[#3f3f3f] rounded-[6px] transition-colors">
                      {hasRealAnalytics ? "Refresh Connection" : "Upgrade to Analytics Access"}
                    </button>
                  </div>
                </div>
              </div>
            )}
            
            {user && (
              <div className="hidden sm:flex items-center gap-2 pr-1 border-r border-[#3f3f3f] mr-1">
                {user.picture && (
                  <img
                    data-testid={NAV.userAvatar}
                    src={user.picture}
                    alt=""
                    className="w-7 h-7 rounded-full border border-[#3f3f3f]"
                    referrerPolicy="no-referrer"
                  />
                )}
              </div>
            )}
            
            {user && (
              <button
                data-testid={NAV.logoutButton}
                onClick={onLogout}
                className="inline-flex items-center gap-1 text-[13px] text-[#aaaaaa] hover:text-[#f1f1f1] px-2.5 py-1.5 rounded-[6px] hover:bg-[#282828] transition-colors"
                title="Logout"
              >
                <LogOut size={16} />
              </button>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
}
