import { useState, useEffect } from 'react';

const EN = {
  // TopNav
  previewers_ai: "previewers.ai",
  analyze: "Analyze",
  about: "About",
  connect_youtube: "Connect YouTube",
  
  // Hero
  hero_title: "Catch the Boring Parts Before You Upload.",
  hero_subtitle: "Simulate viewers to find which minutes lose retention and fix them before your video ever hits YouTube.",
  
  // Tabs
  tab_media: "Media",
  tab_script: "Script",
  
  // Dropzone
  drop_title: "Drop your video or audio here",
  drop_subtitle: "MP4, MOV, WebM, MP3, WAV, M4A, PDF · Max 25MB",
  uploading_file: "Uploading file…",
  video_uploaded: "File uploaded",
  frames: "frames",
  transcript_ok: "Transcript ✓",
  remove: "Remove",
  
  // Script text area
  script_placeholder: "Paste your script here. Your script can be in any format. The more detail you provide, such as timestamps, the more accurate the results will be.",
  try_example: "Try a script example",
  
  // Analyze bar
  model_placeholder: "Model",
  analyze_btn: "Analyze",
  analyzing_btn: "Analyzing…",
  
  // Transcribe & Analyze Stages
  transcribing: "Transcribing",
  watching_video: "Watching your video..",
  listening_audio: "Listening to your audio...",
  transcribing_media: "Transcribing your media...",
  reading_script: "Reading your script...",
  evaluating_pacing: "Evaluating pacing and structure...",
  analyzing_retention: "Analyzing viewer retention risks...",
  generating_recommendations: "Hang tight, generating recommendations...",
  
  // Additional
  error_no_signal: "Add a video or paste a script before analyzing.",
};

const ID = {
  // TopNav
  previewers_ai: "previewers.ai",
  analyze: "Analisis",
  about: "Tentang",
  connect_youtube: "Koneksikan YouTube",
  
  // Hero
  hero_title: "Tangkap Bagian Membosankan Sebelum Upload.",
  hero_subtitle: "Simulasikan penonton untuk menemukan menit ke berapa retensi turun dan perbaiki sebelum videomu masuk YouTube.",
  
  // Tabs
  tab_media: "Media",
  tab_script: "Skrip",
  
  // Dropzone
  drop_title: "Tarik video atau audio ke sini",
  drop_subtitle: "MP4, MOV, WebM, MP3, WAV, M4A, PDF · Maks 25MB",
  uploading_file: "Mengunggah file…",
  video_uploaded: "File berhasil diunggah",
  frames: "frame",
  transcript_ok: "Transkrip ✓",
  remove: "Hapus",
  
  // Script text area
  script_placeholder: "Tempel skripmu di sini. Format apa saja bisa. Semakin detail (misal ada timestamp), semakin akurat hasilnya.",
  try_example: "Coba contoh skrip",
  
  // Analyze bar
  model_placeholder: "Model AI",
  analyze_btn: "Mulai Analisis",
  analyzing_btn: "Menganalisis…",
  
  // Transcribe & Analyze Stages
  transcribing: "Mentranskripsi",
  watching_video: "Menonton videomu..",
  listening_audio: "Mendengarkan audiomu...",
  transcribing_media: "Mentranskripsi mediamu...",
  reading_script: "Membaca skripmu...",
  evaluating_pacing: "Mengevaluasi alur dan struktur...",
  analyzing_retention: "Menganalisis risiko penurunan retensi...",
  generating_recommendations: "Tunggu sebentar, menyusun rekomendasi...",
  
  // Additional
  error_no_signal: "Masukkan video atau skrip sebelum memulai analisis.",
};

const DICTIONARIES = {
  en: EN,
  id: ID,
};

export function useTranslation() {
  const [lang, setLang] = useState('en');

  useEffect(() => {
    const userLang = navigator.language || navigator.userLanguage;
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (userLang.toLowerCase().startsWith('id') || tz.includes('Jakarta') || tz.includes('Makassar') || tz.includes('Jayapura') || tz.includes('Pontianak')) {
      setLang('id');
    }
  }, []);

  const t = (key) => {
    return DICTIONARIES[lang][key] || EN[key] || key;
  };

  return { t, lang, setLang };
}
