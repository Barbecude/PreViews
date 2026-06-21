import React, { useRef, useState, useEffect } from "react";
import { Play, Pause, Volume2, VolumeX, Maximize } from "lucide-react";

export default function InteractiveVideoPlayer({ videoFile, criticalMoments, videoRef }) {
  const [url, setUrl] = useState("");
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  const [hoveredMoment, setHoveredMoment] = useState(null);

  const internalRef = useRef(null);
  const playerRef = videoRef || internalRef;
  const containerRef = useRef(null);

  useEffect(() => {
    if (videoFile) {
      const objectUrl = URL.createObjectURL(videoFile);
      setUrl(objectUrl);
      return () => URL.revokeObjectURL(objectUrl);
    }
  }, [videoFile]);

  const togglePlay = () => {
    if (playerRef.current) {
      if (isPlaying) playerRef.current.pause();
      else playerRef.current.play();
      setIsPlaying(!isPlaying);
    }
  };

  const handleTimeUpdate = () => {
    if (playerRef.current) {
      setCurrentTime(playerRef.current.currentTime);
      setProgress((playerRef.current.currentTime / playerRef.current.duration) * 100);
    }
  };

  const handleLoadedMetadata = () => {
    if (playerRef.current) {
      setDuration(playerRef.current.duration);
    }
  };

  const handleSeek = (e) => {
    if (playerRef.current && duration) {
      const rect = e.currentTarget.getBoundingClientRect();
      const clickX = e.clientX - rect.left;
      const newTime = (clickX / rect.width) * duration;
      playerRef.current.currentTime = newTime;
      setProgress((newTime / duration) * 100);
    }
  };

  const toggleMute = () => {
    if (playerRef.current) {
      playerRef.current.muted = !isMuted;
      setIsMuted(!isMuted);
    }
  };

  const toggleFullscreen = () => {
    if (containerRef.current) {
      if (document.fullscreenElement) {
        document.exitFullscreen();
      } else {
        containerRef.current.requestFullscreen();
      }
    }
  };

  const formatTime = (seconds) => {
    if (isNaN(seconds)) return "0:00";
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    return `${m}:${s.toString().padStart(2, "0")}`;
  };

  const getSeverityColor = (severity) => {
    if (severity === "high") return "bg-destructive";
    if (severity === "medium") return "bg-amber-500";
    return "bg-emerald-500";
  };

  return (
    <div ref={containerRef} className="relative group w-full bg-black rounded-xl overflow-hidden border border-border flex flex-col">
      {/* Video Element */}
      <div className="relative w-full aspect-video bg-black flex items-center justify-center cursor-pointer" onClick={togglePlay}>
        {url ? (
          <video
            ref={playerRef}
            src={url}
            className="w-full h-full object-contain"
            onTimeUpdate={handleTimeUpdate}
            onLoadedMetadata={handleLoadedMetadata}
            onPlay={() => setIsPlaying(true)}
            onPause={() => setIsPlaying(false)}
            onEnded={() => setIsPlaying(false)}
          />
        ) : (
          <div className="text-muted-foreground text-sm">No video file available</div>
        )}
        
        {/* Big Play Button Overlay (Optional) */}
        {!isPlaying && url && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/30 pointer-events-none">
            <div className="w-16 h-16 rounded-full bg-primary/80 flex items-center justify-center text-primary-foreground backdrop-blur-sm">
              <Play fill="currentColor" size={28} className="ml-1" />
            </div>
          </div>
        )}
      </div>

      {/* Controls Container */}
      <div className="p-3 bg-secondary/80 backdrop-blur-md border-t border-border/50 flex flex-col gap-2">
        {/* Custom Progress Bar with Severity Dots */}
        <div 
          className="relative h-2 w-full bg-secondary-foreground/20 rounded-full cursor-pointer"
          onClick={handleSeek}
        >
          {/* Progress Fill */}
          <div 
            className="absolute top-0 left-0 h-full bg-primary rounded-full pointer-events-none transition-all duration-100"
            style={{ width: `${progress}%` }}
          />

          {/* Critical Moment Dots */}
          {duration > 0 && criticalMoments && criticalMoments.map((moment, idx) => {
            const pos = (moment.timestamp_seconds / duration) * 100;
            // clamp pos between 0 and 100
            const clampedPos = Math.max(0, Math.min(100, pos));
            return (
              <div
                key={idx}
                className={`absolute top-1/2 -translate-y-1/2 w-3 h-3 rounded-full border-2 border-background cursor-pointer hover:scale-150 transition-transform z-10 ${getSeverityColor(moment.severity)}`}
                style={{ left: `calc(${clampedPos}% - 6px)` }}
                onMouseEnter={() => setHoveredMoment(moment)}
                onMouseLeave={() => setHoveredMoment(null)}
                onClick={(e) => {
                  e.stopPropagation();
                  if (playerRef.current) playerRef.current.currentTime = moment.timestamp_seconds;
                }}
              >
                {/* Tooltip */}
                {hoveredMoment === moment && (
                  <div className="absolute bottom-full mb-2 left-1/2 -translate-x-1/2 w-64 bg-card text-card-foreground p-3 rounded-xl shadow-xl border border-border z-50 pointer-events-none text-xs flex flex-col gap-1">
                    <div className="font-bold flex items-center gap-1">
                      <span className="opacity-70">{moment.timestamp_label}</span>
                      <span className="uppercase text-[10px] px-1.5 py-0.5 bg-secondary rounded-sm">{moment.severity}</span>
                    </div>
                    <p className="text-foreground/90 mt-1">{moment.description}</p>
                    <p className="text-primary mt-1 font-medium bg-primary/10 p-1.5 rounded-md">{moment.suggestion}</p>
                    
                    {/* Tooltip caret */}
                    <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-2 h-2 bg-card border-r border-b border-border rotate-45" />
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Playback Controls */}
        <div className="flex items-center justify-between mt-1">
          <div className="flex items-center gap-3">
            <button onClick={togglePlay} className="text-foreground hover:text-primary transition-colors">
              {isPlaying ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" />}
            </button>
            <div className="text-xs font-medium font-mono text-muted-foreground w-24">
              {formatTime(currentTime)} / {formatTime(duration)}
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button onClick={toggleMute} className="text-foreground hover:text-primary transition-colors">
              {isMuted ? <VolumeX size={18} /> : <Volume2 size={18} />}
            </button>
            <button onClick={toggleFullscreen} className="text-foreground hover:text-primary transition-colors">
              <Maximize size={16} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
