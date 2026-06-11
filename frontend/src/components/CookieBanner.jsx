import React, { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { X } from "lucide-react";
import { useTranslation } from "@/hooks/useTranslation";

export default function CookieBanner() {
  const [show, setShow] = useState(false);
  const { lang } = useTranslation();

  useEffect(() => {
    const consent = localStorage.getItem("cookie_consent");
    if (!consent) {
      setShow(true);
    }
  }, []);

  if (!show) return null;

  const handleAccept = () => {
    localStorage.setItem("cookie_consent", "accepted");
    setShow(false);
  };

  const handleReject = () => {
    localStorage.setItem("cookie_consent", "rejected");
    setShow(false);
  };

  const titleText = lang === "id" ? "Kami menghargai privasi Anda" : "We value your privacy";
  const descText = lang === "id" 
    ? "Kami menggunakan cookie untuk meningkatkan pengalaman penelusuran Anda, menyajikan konten yang dipersonalisasi, dan menganalisis lalu lintas kami. Dengan mengklik \"Terima\", Anda menyetujui penggunaan cookie kami."
    : "We use cookies to enhance your browsing experience, serve personalized content, and analyze our traffic. By clicking \"Accept\", you consent to our use of cookies.";
  const rejectText = lang === "id" ? "Tolak" : "Reject";
  const acceptText = lang === "id" ? "Terima" : "Accept";

  return (
    <div className="fixed bottom-0 left-0 right-0 z-50 p-4 pointer-events-none sm:p-6 animate-in slide-in-from-bottom-10">
      <div className="max-w-md mx-auto sm:ml-auto sm:mr-0 pointer-events-auto bg-popover border border-border shadow-2xl rounded-2xl p-5 sm:p-6">
        <div className="flex justify-between items-start mb-3">
          <h3 className="font-semibold text-foreground text-base">{titleText}</h3>
          <button onClick={handleReject} className="text-muted-foreground hover:text-foreground">
            <X size={16} />
          </button>
        </div>
        <p className="text-sm text-muted-foreground mb-5 leading-relaxed">
          {descText}
        </p>
        <div className="flex items-center gap-3 w-full">
          <Button variant="outline" onClick={handleReject} className="flex-1 rounded-full">
            {rejectText}
          </Button>
          <Button onClick={handleAccept} className="flex-1 rounded-full">
            {acceptText}
          </Button>
        </div>
      </div>
    </div>
  );
}
