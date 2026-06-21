import { NextResponse } from "next/server";
import { buildAuthUrl } from "@/lib/youtube-oauth";
import clientPromise from "@/lib/mongodb";

export async function GET() {
  if (!process.env.GOOGLE_OAUTH_CLIENT_ID || !process.env.GOOGLE_OAUTH_CLIENT_SECRET) {
    return NextResponse.json({ detail: "OAuth not configured." }, { status: 503 });
  }

  // Generate random state
  const state = crypto.randomUUID().replace(/-/g, "").slice(0, 24);

  try {
    const client = await clientPromise;
    const db = client.db(process.env.DB_NAME);
    
    await db.collection("oauth_states").insertOne({
      state,
      flow: "google_login",
      created_at: new Date().toISOString(),
    });

    const url = buildAuthUrl(state, ["openid", "email", "profile"]);
    return NextResponse.json({ auth_url: url });
  } catch (e) {
    console.error("Failed to initiate Google Login:", e);
    return NextResponse.json({ detail: "Internal Server Error" }, { status: 500 });
  }
}
