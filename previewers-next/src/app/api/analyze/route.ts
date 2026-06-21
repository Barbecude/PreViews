import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { sql } from "@/lib/neon";
import { analyzeContent } from "@/lib/analyze";
import crypto from "crypto";

export async function POST(request: Request) {
  try {
    const req = await request.json();
    const user = await getCurrentUser();

    let signals: string[] = [];
    let script = req.script?.trim() || null;
    let frames = req.frames || null;
    let channelProfile = null;
    let videoLength = null;

    if (req.video_upload_id) {
      signals.push("Video upload");
      videoLength = 60; // fallback duration for pacing analysis if we don't have the real one
    }

    if (req.use_channel_profile && user) {
      const cps = await sql`SELECT profile, videos FROM channel_profiles WHERE user_id = ${user.user_id}`;
      const cp = cps[0];

      if (cp && cp.profile) {
        channelProfile = { ...cp.profile, videos: cp.videos };
        if (channelProfile.has_real_analytics) {
          signals.push("Real channel analytics (audience retention, CTR)");
        } else {
          signals.push("Public channel patterns (titles, durations, views)");
        }
      }
    }

    if (script) {
      signals.push("Script");
    }

    if (frames && frames.length > 0) {
      signals.push("Visual frames");
    }

    if (!script && !videoLength && !channelProfile) {
      return NextResponse.json(
        { detail: "Provide at least one signal: a script, a video, or connect your channel." },
        { status: 400 }
      );
    }

    if (script && script.length < 10) {
      return NextResponse.json({ detail: "Script too short. Minimum 10 characters." }, { status: 400 });
    }
    if (script && script.length > 200000) {
      return NextResponse.json({ detail: "Script too long. Max 200,000 characters." }, { status: 400 });
    }

    const result = await analyzeContent({
      script,
      creatorContext: req.creator_context,
      videoLengthSeconds: videoLength,
      frames,
      channelProfile,
      signalsUsed: signals,
      model: req.model,
      language: req.language,
    });

    if (user) {
      await sql`
        INSERT INTO analyses (analysis_id, user_id, title, signals, result, created_at)
        VALUES (${crypto.randomUUID().replace(/-/g, "")}, ${user.user_id}, ${req.title || (script ? script.substring(0, 80) : "Untitled analysis")}, ${JSON.stringify(signals)}, ${JSON.stringify(result)}, ${new Date().toISOString()})
      `;
    }

    result.signals_used = signals;
    return NextResponse.json(result);
  } catch (e: any) {
    console.error("Analyze failed:", e);
    return NextResponse.json({ detail: e.message || "Analysis failed" }, { status: 500 });
  }
}
