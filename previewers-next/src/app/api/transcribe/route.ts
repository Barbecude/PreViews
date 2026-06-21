import { NextResponse } from "next/server";
import Groq from "groq-sdk";
import crypto from "crypto";
import fs from "fs";
import os from "os";
import path from "path";

// Note: Next.js API Routes have a 4.5MB limit by default on Vercel unless configured otherwise.
// For large files, a direct-to-S3 upload or Vercel Blob should be used in production.

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get("file") as File;

    if (!file) {
      return NextResponse.json({ detail: "No file provided" }, { status: 400 });
    }

    const maxMb = 25;
    if (file.size > maxMb * 1024 * 1024) {
      return NextResponse.json({ detail: `File too large. Max ${maxMb}MB for Next.js preview.` }, { status: 400 });
    }

    const apiKey = process.env.GROQ_API_KEY;
    if (!apiKey) {
      return NextResponse.json({ detail: "GROQ_API_KEY not configured for transcription." }, { status: 503 });
    }

    // Write file to temp dir for Groq SDK
    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);
    const tmpPath = path.join(os.tmpdir(), `${crypto.randomUUID()}-${file.name}`);
    fs.writeFileSync(tmpPath, buffer);

    try {
      const groq = new Groq({ apiKey });
      const transcription = await groq.audio.transcriptions.create({
        file: fs.createReadStream(tmpPath),
        model: "whisper-large-v3",
        response_format: "json",
      });

      // Dummy upload_id since we aren't caching frames in Vercel memory
      const upload_id = crypto.randomUUID().replace(/-/g, "");

      return NextResponse.json({
        upload_id,
        transcript: transcription.text,
        duration_seconds: 0,
        frame_count: 0,
        has_visual: false,
        filename: file.name,
      });
    } finally {
      if (fs.existsSync(tmpPath)) {
        fs.unlinkSync(tmpPath);
      }
    }
  } catch (e: any) {
    console.error("Transcribe failed:", e);
    return NextResponse.json({ detail: e.message || "Transcription failed" }, { status: 500 });
  }
}
