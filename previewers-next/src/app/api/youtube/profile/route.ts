import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import clientPromise from "@/lib/mongodb";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ detail: "Not authenticated" }, { status: 401 });
  }

  try {
    const client = await clientPromise;
    const db = client.db(process.env.DB_NAME);

    const profile = await db.collection("channel_profiles").findOne(
      { user_id: user.user_id },
      { projection: { _id: 0 } }
    );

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
