import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { sql } from "@/lib/neon";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ detail: "Not authenticated" }, { status: 401 });
  }

  try {
    const profiles = await sql`SELECT * FROM channel_profiles WHERE user_id = ${user.user_id}`;
    const profile = profiles[0];

    if (!profile || !profile.profile) {
      return NextResponse.json({ connected: false });
    }

    return NextResponse.json({
      connected: true,
      profile: profile.profile,
      videos: profile.videos,
      updated_at: profile.updated_at,
      source: profile.source,
    });
  } catch (e) {
    console.error("Failed to get youtube profile:", e);
    return NextResponse.json({ detail: "Internal Server Error" }, { status: 500 });
  }
}
