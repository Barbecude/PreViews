import React, { useEffect, useRef } from "react";
import { Loader2 } from "lucide-react";
import { postJson } from "@/lib/http";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;

/**
 * Processes the #session_id={token} fragment from Emergent Auth redirect.
 * REMINDER: DO NOT HARDCODE THE URL, OR ADD ANY FALLBACKS OR REDIRECT URLS, THIS BREAKS THE AUTH
 */
export default function AuthCallback({ onAuthenticated }) {
  const processed = useRef(false);

  useEffect(() => {
    if (processed.current) return;
    processed.current = true;

    let cancelled = false;
    const run = async () => {
      const hash = window.location.hash || "";
      const m = hash.match(/session_id=([^&]+)/);
      if (!m) {
        window.history.replaceState({}, "", "/");
        if (!cancelled) onAuthenticated?.(null);
        return;
      }
      const sessionId = decodeURIComponent(m[1]);

      try {
        const data = await postJson(`${BACKEND_URL}/api/auth/session`, {}, {
          headers: { "X-Session-ID": sessionId },
        });
        if (!cancelled) onAuthenticated?.(data.user);
      } catch (e) {
        console.error("Auth callback failed", e);
        if (!cancelled) onAuthenticated?.(null);
      } finally {
        window.history.replaceState({}, "", "/");
      }
    };
    run();
    return () => {
      cancelled = true;
    };
  }, [onAuthenticated]);

  return (
    <div className="min-h-screen flex items-center justify-center text-[14px] text-[#787774]">
      <Loader2 size={18} className="animate-spin mr-2" /> Signing you in…
    </div>
  );
}
