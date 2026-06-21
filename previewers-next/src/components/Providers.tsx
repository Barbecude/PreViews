"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ThemeProvider } from "next-themes";
import { useState } from "react";
import { Toaster } from "sonner";
import CookieBanner from "@/components/CookieBanner";
import FeaturePopup from "@/components/FeaturePopup";
import LayoutWrapper from "@/components/LayoutWrapper";

export default function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(() => new QueryClient());

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
        <LayoutWrapper>
          {children}
        </LayoutWrapper>
        <Toaster richColors position="bottom-right" />
        <CookieBanner />
        <FeaturePopup />
      </ThemeProvider>
    </QueryClientProvider>
  );
}
