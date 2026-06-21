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
    const avgRet = channelProfile.top_video_avg_view_percentage || 0;

    let vidsStr = "";
    (channelProfile.top_5_videos || []).forEach((v: any, i: number) => {
      vidsStr += `${i + 1}. "${v.title || ""}" — retensi ${v.avg_view_percentage || 0}% — durasi ${v.duration || 0} detik — views ${v.views || 0}\n`;
    });

    channelDataStr = `
=============================================================
STATUS YOUTUBE: SUDAH TERHUBUNG! 
BERIKUT ADALAH DATA HISTORI CHANNEL YOUTUBE PENGGUNA:
=============================================================
Niche channel: ${niche}
Total video: ${totalVids}
Rata-rata retensi: ${avgRet}%

Riwayat 5 video terbaik:
${vidsStr}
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
      const ctr = channelProfile.top_video_avg_ctr_percent;
      const retention = channelProfile.top_video_avg_view_percentage;
      const ctrStr = ctr !== undefined ? `${ctr}% (Source: YouTube Analytics API, Field: ctr_percent)` : fallbackMsg;
      const retentionStr = retention !== undefined ? `${retention}% (Source: YouTube Analytics API, Field: averageViewPercentage)` : fallbackMsg;
      result.comparison_against_previous = `Top videos CTR: ${ctrStr}\n\nTop videos Average View Percentage: ${retentionStr}`;
    }
    if (!result.historical_correlation) {
      result.historical_correlation = "AI qualitatively analyzed correlation with past top videos.";
    }
  }

  return result;
}
