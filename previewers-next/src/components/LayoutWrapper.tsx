"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter, usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import TopNav from "@/components/TopNav";
import Footer from "@/components/Footer";
import AuthCallback from "@/components/AuthCallback";
import { getJson, postJson, BACKEND } from "@/lib/http";

export default function LayoutWrapper({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();
  const router = useRouter();
  const pathname = usePathname();

  const [isProcessingAuth, setIsProcessingAuth] = useState(
    typeof window !== "undefined" && window.location.hash?.includes("session_id=")
  );

  const { data: user } = useQuery({
    queryKey: ["auth-me"],
    queryFn: async () => {
      try {
        return await getJson(`${BACKEND}/api/auth/me`);
      } catch {
        return null;
      }
    },
    enabled: !isProcessingAuth,
    retry: false,
    staleTime: 60_000,
  });

  useQuery({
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

  const handleLogout = async () => {
    try {
      await postJson(`${BACKEND}/api/auth/logout`, {});
    } catch {
      /* ignore */
    }
    queryClient.setQueryData(["auth-me"], null);
    queryClient.invalidateQueries({ queryKey: ["youtube-profile"] });
  };

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const ytOAuth = params.get("yt_oauth");
    if (ytOAuth) {
      const url = new URL(window.location.href);
      url.searchParams.delete("yt_oauth");
      url.searchParams.delete("reason");
      window.history.replaceState({}, "", url.pathname + url.hash);

      if (ytOAuth === "success") {
        toast.success("YouTube connected!", {
          description: "Your retention curves and CTR data are now available.",
          duration: 5000,
        });
        queryClient.invalidateQueries({ queryKey: ["youtube-profile"] });
        queryClient.invalidateQueries({ queryKey: ["auth-me"] });
      } else {
        const reason = params.get("reason") || "unknown";
        toast.error("YouTube OAuth failed", {
          description: `Could not connect your channel: ${reason}`,
          duration: 6000,
        });
      }
    }
  }, [queryClient]);

  const handleScrollTo = (target: string) => {
    if (target === "about") {
      router.push("/about");
      window.scrollTo(0, 0);
    } else {
      if (pathname !== "/") {
        router.push("/");
        setTimeout(() => {
          const el = document.getElementById(target);
          if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
          else if (target === "top") window.scrollTo({ top: 0, behavior: "smooth" });
        }, 300);
      } else {
        const el = document.getElementById(target);
        if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
        else if (target === "top") window.scrollTo({ top: 0, behavior: "smooth" });
      }
    }
  };

  if (isProcessingAuth) {
    return <AuthCallback onAuthenticated={(u: any) => {
      if (u) queryClient.setQueryData(["auth-me"], u);
      window.history.replaceState({}, "", window.location.pathname + window.location.search);
      setIsProcessingAuth(false);
    }} />;
  }

  return (
    <>
      <TopNav user={user || null} onLogout={handleLogout} onScrollTo={handleScrollTo} />
      <main>{children}</main>
      <Footer onScrollTo={handleScrollTo} />
    </>
  );
}
