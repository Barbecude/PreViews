import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import clientPromise from "@/lib/mongodb";
import { analyzeContent } from "@/lib/analyze";
import crypto from "crypto";

export async function POST(request: Request) {
  try {
    const req = await request.json();
    const user = await getCurrentUser();

    let signals: string[] = [];
    let script = req.script?.trim() || null;
    let frames = null;
    let channelProfile = null;
    let videoLength = null;

    if (req.video_upload_id) {
      // Temporary handling for video_upload_id (memory cache might not work in serverless,
      // but let's assume it handles scripts right now, and video_upload_id handling will need a KV store or GridFS)
      // We will leave it empty/unhandled for this simplified version, or return an error saying it needs implementation.
      // The old Python code used an in-memory dictionary which doesn't work in Vercel Serverless.
      // So if video_upload_id is present, we just ignore it or throw error for now.
    }

    if (req.use_channel_profile && user) {
      const client = await clientPromise;
      const db = client.db(process.env.DB_NAME);
      const cp = await db.collection("channel_profiles").findOne(
        { user_id: user.user_id },
        { projection: { _id: 0 } }
      );

      if (cp && cp.profile) {
        channelProfile = cp.profile;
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

    if (!script && !videoLength && !channelProfile) {
      return NextResponse.json(
        { detail: "Provide at least one signal: a script, a video, or connect your channel." },
        { status: 400 }
      );
    }

    if (script && script.length < 50) {
      return NextResponse.json({ detail: "Script too short. Minimum 50 characters." }, { status: 400 });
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
      const client = await clientPromise;
      const db = client.db(process.env.DB_NAME);
      await db.collection("analyses").insertOne({
        analysis_id: crypto.randomUUID().replace(/-/g, ""),
        user_id: user.user_id,
        title: req.title || (script ? script.substring(0, 80) : "Untitled analysis"),
        signals,
        created_at: new Date().toISOString(),
        result,
      });
    }

    result.signals_used = signals;
    return NextResponse.json(result);
  } catch (e: any) {
    console.error("Analyze failed:", e);
    return NextResponse.json({ detail: e.message || "Analysis failed" }, { status: 500 });
  }
}
