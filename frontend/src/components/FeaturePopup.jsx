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
      const hasSeen = localStorage.getItem("seen_real_audience_popup_v2");
      if (!hasSeen) {
        setShow(true);
      }
    };
    window.addEventListener("trigger_feature_popup", handleTrigger);
    return () => window.removeEventListener("trigger_feature_popup", handleTrigger);
  }, []);

  if (!show) return null;

  const handleClose = () => {
    localStorage.setItem("seen_real_audience_popup_v2", "true");
    setShow(false);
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

        <div className="relative">
          <img src="/retention-illustration.png" alt="Real Audience Illustration" className="w-full h-auto object-cover bg-secondary/30" />
          
          <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-transparent pointer-events-none" />
          
          <div className="absolute bottom-4 right-4 sm:bottom-6 sm:right-6 text-right">
            <h2 className="text-2xl sm:text-3xl md:text-4xl font-extrabold tracking-tight text-white drop-shadow-lg leading-[1.1]">
              Real Audience,<br/>Real Retention
            </h2>
          </div>
        </div>
        
        <div className="p-6 sm:p-8 text-center pt-6">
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
