import { NextResponse } from "next/server";
import { buildAuthUrl } from "@/lib/youtube-oauth";
import { sql } from "@/lib/neon";

export async function GET(request: Request) {
  if (!process.env.GOOGLE_OAUTH_CLIENT_ID || !process.env.GOOGLE_OAUTH_CLIENT_SECRET) {
    return NextResponse.json({ detail: "OAuth not configured." }, { status: 503 });
  }

  // Generate random state
  const state = crypto.randomUUID().replace(/-/g, "").slice(0, 24);
  const protocol = request.headers.get("x-forwarded-proto") || (request.url.startsWith("https") ? "https" : "http");
  const host = request.headers.get("x-forwarded-host") || request.headers.get("host");
  const origin = host ? `${protocol}://${host}` : new URL(request.url).origin;

  try {
    await sql`
      INSERT INTO oauth_states (state, flow, created_at)
      VALUES (${state}, 'youtube_connect', ${new Date().toISOString()})
    `;

    const url = buildAuthUrl(state, undefined, origin);
    return NextResponse.json({ auth_url: url });
  } catch (e) {
    console.error("Failed to initiate YouTube Login:", e);
    return NextResponse.json({ detail: "Internal Server Error" }, { status: 500 });
  }
}

