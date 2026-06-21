import React, { useState, useEffect } from "react";
import Link from "next/link";
import { LogOut, Check, BarChart3 } from "lucide-react";
import { NAV } from "@/constants/testIds";
import { useQuery } from "@tanstack/react-query";
import { getJson, BACKEND } from "@/lib/http";
import { useTranslation } from "@/hooks/useTranslation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Card } from "@/components/ui/card";

export default function TopNav({ user, onLogout, onScrollTo }) {
  const [scrolled, setScrolled] = useState(false);
  const { t } = useTranslation();

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 10);
    };
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);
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
    <nav className={`sticky top-0 z-50 transition-all duration-300 ${scrolled ? "bg-background/30 backdrop-blur-xl border-b border-border/40 supports-[backdrop-filter]:bg-background/30" : "bg-transparent border-transparent"}`}>
      <div className="max-w-[1100px] mx-auto px-6 sm:px-10 h-14 flex items-center justify-between">
        <button
          data-testid={NAV.logo}
          onClick={() => onScrollTo?.("top")}
          className="flex items-center gap-2"
        >
          <span className="text-xl font-semibold text-foreground tracking-tight">{t('previewers_ai')}</span>
        </button>

        <div className="hidden sm:flex items-center gap-4">
          <Button variant="ghost" size="sm" onClick={() => onScrollTo?.("analyze")} className="text-muted-foreground hover:text-foreground">
            {t('analyze')}
          </Button>
          <Button variant="ghost" size="sm" onClick={() => onScrollTo?.("about")} className="text-muted-foreground hover:text-foreground">
            {t('about')}
          </Button>
          <Link href="/become-viewer" className="text-sm font-medium text-muted-foreground hover:text-foreground px-3">
            Jadilah Penonton
          </Link>
        </div>

        <div className="flex items-center gap-2 sm:gap-4">
          <div className="flex items-center gap-3">
            {(!user || !ytProfile) ? (
              <Button
                variant="outline"
                size="sm"
                onClick={connectYouTubeOAuth}
                className="font-bold border-none !bg-white !text-black hover:!bg-neutral-200"
              >
                <img src="/icon/google.png" alt="Google" className="w-4 h-4 mr-2 object-contain shrink-0" />
                Masuk
              </Button>
            ) : (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="sm" className="rounded-full pl-1 pr-3">
                    <div className="relative mr-2 shrink-0">
                      <Avatar className="w-6 h-6 shrink-0">
                        <AvatarImage src={ytProfile.thumbnail || ""} className="object-cover" />
                        <AvatarFallback className="text-[10px]">{ytProfile.title?.[0] || "Y"}</AvatarFallback>
                      </Avatar>
                    </div>
                    <span className="truncate max-w-[100px]">{ytProfile.title}</span>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-[320px] p-4">
                  <div className="flex items-center gap-3 mb-4">
                    <Avatar className="w-12 h-12 shrink-0">
                      <AvatarImage src={ytProfile.thumbnail || ""} className="object-cover" />
                      <AvatarFallback>{ytProfile.title?.[0] || "Y"}</AvatarFallback>
                    </Avatar>
                    <div>
                      <div className="text-[15px] font-bold text-foreground truncate max-w-[200px]">{ytProfile.title}</div>
                      <div className="text-xs text-muted-foreground mt-0.5">
                        {hasRealAnalytics ? (
                          <span className="flex items-center gap-1 text-emerald-500"><Check size={12} /> Analytics Connected</span>
                        ) : (
                          <span>Public Data Only</span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Stats Grid */}
                  <div className="grid grid-cols-3 gap-2 text-center text-xs mb-4">
                    <Card className="p-2 bg-secondary/50 border-none shadow-none">
                      <div className="text-muted-foreground mb-1">Subscribers</div>
                      <div className="font-bold text-foreground">{ytProfile.subscriber_count?.toLocaleString() || "0"}</div>
                    </Card>
                    <Card className="p-2 bg-secondary/50 border-none shadow-none">
                      <div className="text-muted-foreground mb-1">Views</div>
                      <div className="font-bold text-foreground">{ytProfile.total_views?.toLocaleString() || "0"}</div>
                    </Card>
                    <Card className="p-2 bg-secondary/50 border-none shadow-none">
                      <div className="text-muted-foreground mb-1">Videos</div>
                      <div className="font-bold text-foreground">{ytProfile.video_count?.toLocaleString() || "0"}</div>
                    </Card>
                  </div>

                  <div className="text-[11px] text-muted-foreground flex justify-between items-center mb-4">
                    <span>Last Synced:</span>
                    <span>{ytProfileData?.updated_at ? new Date(ytProfileData.updated_at).toLocaleString() : 'Just now'}</span>
                  </div>

                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={connectYouTubeOAuth} className="cursor-pointer justify-center text-xs mt-2">
                    {hasRealAnalytics ? "Refresh Connection" : "Upgrade to Analytics Access"}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}

            {user && (
              <div className="hidden sm:flex items-center gap-2 pr-1 border-r border-border mr-1">
                {user.picture && (
                  <Avatar className="w-7 h-7">
                    <AvatarImage src={user.picture} referrerPolicy="no-referrer" />
                    <AvatarFallback>U</AvatarFallback>
                  </Avatar>
                )}
              </div>
            )}

            {user && (
              <Button
                variant="ghost"
                size="icon"
                onClick={onLogout}
                className="text-muted-foreground hover:text-foreground h-8 w-8"
                title="Logout"
              >
                <LogOut size={16} />
              </Button>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
}
