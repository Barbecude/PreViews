import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { sql } from "@/lib/neon";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ detail: "Not authenticated" }, { status: 401 });
  }

  try {
    const profiles = await sql`SELECT profile, videos FROM channel_profiles`;

    let allVideos: any[] = [];
    
    if (profiles) {
      profiles.forEach((p) => {
        if (Array.isArray(p.videos)) {
          p.videos.forEach((v: any) => {
            allVideos.push({
              video: v,
              channel: {
                title: p.profile?.title,
                thumbnail: p.profile?.thumbnail,
              },
            });
          });
        }
      });
    }

    // Shuffle and pick 20
    allVideos.sort(() => 0.5 - Math.random());
    const items = allVideos.slice(0, 20);

    return NextResponse.json({ items });
  } catch (e) {
    console.error("Failed to fetch viewer videos:", e);
    return NextResponse.json({ detail: "Internal Server Error" }, { status: 500 });
  }
}
