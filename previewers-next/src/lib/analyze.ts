import { GoogleGenAI } from "@google/genai";
import { SYSTEM_PROMPT } from "./prompt";

const MODEL_PROVIDERS = {
  "gemini-2.5-flash": { provider: "google", name: "gemini-2.5-flash" },
  "gemini-2.5-pro": { provider: "google", name: "gemini-2.5-pro" },
  "claude-sonnet-4-20250514": { provider: "anthropic", name: "claude-sonnet-4-20250514" },
  "gpt-4o-mini": { provider: "openai", name: "gpt-4o-mini" },
  "gpt-4o": { provider: "openai", name: "gpt-4o" },
  "llama-3.3-70b-versatile": { provider: "groq", name: "llama-3.3-70b-versatile" },
  "llama-3.2-11b-vision-preview": { provider: "groq", name: "llama-3.2-11b-vision-preview" },
};

const DEFAULT_MODEL = "gemini-2.5-flash";

function extractJson(raw: string) {
  let cleaned = raw.trim();
  cleaned = cleaned.replace(/^```(?:json)?\s*/, "");
  cleaned = cleaned.replace(/\s*```$/, "");
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start !== -1 && end !== -1 && end > start) {
    cleaned = cleaned.substring(start, end + 1);
  }
  return JSON.parse(cleaned);
}

export async function analyzeContent({
  script,
  creatorContext,
  videoLengthSeconds,
  frames,
  channelProfile,
  signalsUsed,
  model = "gemini-2.5-flash",
  language = "en",
}: {
  script?: string | null;
  creatorContext?: string | null;
  videoLengthSeconds?: number | null;
  frames?: { timestamp_seconds: number; b64: string }[] | null;
  channelProfile?: any;
  signalsUsed?: string[];
  model?: string;
  language?: string;
}) {
  const apiKey = process.env.EMERGENT_LLM_KEY || process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("LLM key not configured.");

  const providerInfo = MODEL_PROVIDERS[model as keyof typeof MODEL_PROVIDERS] || MODEL_PROVIDERS[DEFAULT_MODEL];

  const ai = new GoogleGenAI({ apiKey });

  const parts: string[] = [];
  if (signalsUsed?.length) parts.push(`Signals available for this analysis: ${signalsUsed.join(", ")}.`);
  if (creatorContext) parts.push(`Creator context: ${creatorContext}`);
  if (videoLengthSeconds) parts.push(`Hinted video length: ${videoLengthSeconds} seconds`);

  let channelDataStr = "STATUS YOUTUBE: BELUM TERHUBUNG. DATA CHANNEL TIDAK TERSEDIA.";

  if (channelProfile && channelProfile.has_real_analytics) {
    const niche = channelProfile.title || "YouTube Channel";
    const totalVids = channelProfile.video_count || 0;
    
    // Sort videos by views descending to get top 5
    const sortedVideos = (channelProfile.videos || []).sort((a: any, b: any) => (b.views || 0) - (a.views || 0));
    const top5Videos = sortedVideos.slice(0, 5);

    let vidsStr = "";
    top5Videos.forEach((v: any, i: number) => {
      let retentionStr = "N/A";
      let viewsTrendStr = "N/A";

      if (v.analytics) {
        if (v.analytics.retention_graph && v.analytics.retention_graph.length > 0) {
          // Sample retention at 25%, 50%, 75%, 100%
          const r = v.analytics.retention_graph;
          const getPoint = (targetRatio: number) => {
            const point = r.find((p: any) => p.time_ratio >= targetRatio) || r[r.length - 1];
            return point ? Math.round(point.watch_ratio * 100) + "%" : "-";
          };
          retentionStr = `25% durasi=${getPoint(0.25)}, 50% durasi=${getPoint(0.50)}, 75% durasi=${getPoint(0.75)}`;
        }
        if (v.analytics.views_graph && v.analytics.views_graph.length > 0) {
          const vg = v.analytics.views_graph;
          const totalDays = vg.length;
          viewsTrendStr = `Dilihat selama ${totalDays} hari berturut-turut. Puncak view harian: ${Math.max(...vg.map((d: any) => d.views))} views.`;
        }
      }

      vidsStr += `${i + 1}. "${v.title || ""}"\n   - views: ${v.views || 0} | likes: ${v.likes || 0} | durasi: ${v.duration || "N/A"}\n   - Grafik Retensi: ${retentionStr}\n   - Tren Views: ${viewsTrendStr}\n`;
    });

    // Format demographics
    let demoStr = "";
    if (channelProfile.demographics) {
      if (channelProfile.demographics.country) {
        demoStr += "Top Negara Penonton: \n";
        Object.entries(channelProfile.demographics.country)
          .sort((a: any, b: any) => b[1] - a[1])
          .slice(0, 3)
          .forEach(([country, views]) => {
            demoStr += `- ${country}: ${views} views\n`;
          });
      }
      if (channelProfile.demographics.ageGroup) {
        demoStr += "\nTop Umur Penonton: \n";
        Object.entries(channelProfile.demographics.ageGroup)
          .sort((a: any, b: any) => b[1] - a[1])
          .slice(0, 3)
          .forEach(([age, views]) => {
            const ageLabel = age.replace("age", "");
            demoStr += `- ${ageLabel} tahun: ${views} views\n`;
          });
      }
      if (channelProfile.demographics.gender) {
        demoStr += "\nTop Gender Penonton: \n";
        Object.entries(channelProfile.demographics.gender)
          .sort((a: any, b: any) => b[1] - a[1])
          .slice(0, 2)
          .forEach(([gender, views]) => {
            demoStr += `- ${gender}: ${views} views\n`;
          });
      }
    }

    // Format Analytics
    let analyticsStr = "";
    if (channelProfile.analytics) {
      if (channelProfile.analytics.trafficSource) {
        analyticsStr += "Sumber Trafik Utama (Traffic Sources): \n";
        Object.entries(channelProfile.analytics.trafficSource)
          .sort((a: any, b: any) => b[1] - a[1])
          .slice(0, 3)
          .forEach(([source, views]) => {
            analyticsStr += `- ${source}: ${views} views\n`;
          });
      }
      if (channelProfile.analytics.deviceType) {
        analyticsStr += "\nTipe Perangkat Utama (Device Types): \n";
        Object.entries(channelProfile.analytics.deviceType)
          .sort((a: any, b: any) => b[1] - a[1])
          .slice(0, 3)
          .forEach(([device, views]) => {
            analyticsStr += `- ${device}: ${views} views\n`;
          });
      }
    }

    let topicsStr = "";
    if (channelProfile.topics) topicsStr += `\nTopik Channel: ${channelProfile.topics}`;
    if (channelProfile.keywords) topicsStr += `\nKata Kunci (Keywords): ${channelProfile.keywords}`;

    channelDataStr = `
=============================================================
STATUS YOUTUBE: SUDAH TERHUBUNG! 
BERIKUT ADALAH DATA HISTORI CHANNEL YOUTUBE PENGGUNA (28 Hari Terakhir):
=============================================================
Nama Channel: ${niche}
Total video di channel: ${totalVids}${topicsStr}

Riwayat 5 video tersukses (views terbanyak):
${vidsStr || "(belum ada video yang ditarik)"}

Demografi Penonton:
${demoStr || "(data demografi belum tersedia/privat)"}

Analitik Penonton:
${analyticsStr || "(data analitik belum tersedia/privat)"}

INSTRUKSI KHUSUS UNTUK AI:
Analisis video ini berdasarkan data di atas secara personal!
- SEBUTKAN JUDUL SPESIFIK: Wajib mengutip judul video dari data di atas secara langsung (contoh: "Video serupa Anda sebelumnya yang berjudul X mengalami penurunan retensi, sehingga untuk video ini Anda harus...").
- DUKUNG TOPIK BARU: Jika kreator membuat naskah yang topiknya berbeda dengan video sukses masa lalunya, jangan larang mereka. Katakan bahwa tidak apa-apa mencoba hal baru, tapi berikan panduan ekstra agar penonton lama tetap tertarik.
- Jika mayoritas penonton menggunakan MOBILE (HP), sarankan pacing cepat dan teks layar/grafis yang mudah dibaca di layar kecil.
- Jika trafik terbesar dari SEARCH, sarankan optimasi SEO di judul/deskripsi. 
- Jika umur mayoritas 13-17 atau 18-24, pastikan Hook awal sangat cepat (attention span pendek).
- PERHATIKAN GRAFIK RETENSI HISTORIS: Lihat kapan persentase retensi drop paling parah pada riwayat video tersukses. Peringatkan kreator untuk memberikan variasi pacing di sekitar durasi tersebut!
=============================================================
`;
  }

  const finalPrompt = SYSTEM_PROMPT.replace("{{CHANNEL_DATA}}", channelDataStr);

  const fileContents: any[] = [];
  const userText = `Please analyze the following content.\n${parts.join("\n")}\n\nScript/Transcript:\n${script || "(none provided)"}`;

  fileContents.push(userText);

  if (frames && frames.length > 0) {
    for (const frame of frames) {
      fileContents.push({
        inlineData: {
          data: frame.b64,
          mimeType: "image/jpeg",
        },
      });
    }
  }

  const actualModel = providerInfo.provider === "google" ? providerInfo.name : DEFAULT_MODEL;

  const response = await ai.models.generateContent({
    model: actualModel,
    contents: fileContents,
    config: {
      systemInstruction: finalPrompt,
      responseMimeType: "application/json",
      temperature: 0.3,
    },
  });

  const rawText = response.text;
  if (!rawText) throw new Error("Empty response from AI");

  let result: any;
  try {
    result = extractJson(rawText);
  } catch (e) {
    console.error("Failed to parse JSON:", rawText.slice(0, 400));
    throw new Error("AI returned malformed JSON");
  }

  const hasAnalytics = channelProfile && channelProfile.has_real_analytics;
  const fallbackMsg = "This metric cannot be retrieved because YouTube Analytics API does not expose it with the current permissions.";

  if (!hasAnalytics) {
    if (!result.comparison_against_previous) result.comparison_against_previous = fallbackMsg;
    if (!result.historical_correlation) result.historical_correlation = fallbackMsg;
  } else {
    if (!result.comparison_against_previous) {
      result.comparison_against_previous = `AI secara dinamis membandingkan video ini dengan 5 video tersukses Anda sebelumnya (berdasarkan view count) dan demografi penonton (negara & umur).`;
    }
    if (!result.historical_correlation) {
      result.historical_correlation = "AI secara kualitatif menganalisis korelasi naskah/video ini dengan histori masa lalu Anda.";
    }
  }

  return result;
}
