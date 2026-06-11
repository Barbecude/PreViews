import React, { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { X, Users } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";

export default function FeaturePopup() {
  const [show, setShow] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    const handleTrigger = () => {
      const hasSeen = localStorage.getItem("seen_real_audience_popup");
      if (!hasSeen) {
        setShow(true);
      }
    };
    window.addEventListener("trigger_feature_popup", handleTrigger);
    return () => window.removeEventListener("trigger_feature_popup", handleTrigger);
  }, []);

  if (!show) return null;

  const handleClose = () => {
    localStorage.setItem("seen_real_audience_popup", "true");
    setShow(false);
    toast("Tertarik coba penonton sungguhan?", {
      description: "Bergabung dengan daftar tunggu Real Audience untuk menguji retensi videomu nanti.",
      action: {
        label: "Join Waitlist",
        onClick: () => navigate("/real-audience")
      },
      duration: 10000,
    });
  };

  const handleJoin = () => {
    handleClose();
    navigate("/real-audience");
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-background/80 backdrop-blur-sm animate-in fade-in duration-300">
      <div className="relative w-full max-w-lg bg-card text-card-foreground border border-border shadow-lg rounded-xl overflow-hidden animate-in zoom-in-95 duration-300">
        
        <button 
          onClick={handleClose} 
          className="absolute top-4 right-4 z-10 p-2 rounded-full bg-background/50 backdrop-blur opacity-70 hover:opacity-100 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 transition-opacity"
        >
          <X size={16} />
        </button>

        <img src="/retention-illustration.png" alt="Real Audience Illustration" className="w-full h-auto object-cover bg-secondary/30" />
        
        <div className="p-6 sm:p-8 text-center">
          <h2 className="text-xl font-semibold leading-none tracking-tight mb-3">
          Real Audience, Real Retention
        </h2>
        
        <p className="text-sm font-medium text-foreground mb-3">
          Lihat Kapan Penonton Asli Mulai Bosan
        </p>
        
        <p className="text-sm text-muted-foreground mb-8">
          Uji videomu dengan penonton sungguhan dan temukan bagian yang membuat mereka kehilangan minat sebelum videomu tayang secara publik.
        </p>

          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
            <Button onClick={handleClose} variant="outline" className="w-full sm:w-auto">
              Tutup
            </Button>
            <Button onClick={handleJoin} className="w-full sm:w-auto">
              Join Waiting List
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
