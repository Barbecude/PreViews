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

    const items = await db.collection("channel_profiles").aggregate([
      { $unwind: "$videos" },
      { $sample: { size: 20 } },
      {
        $project: {
          _id: 0,
          video: "$videos",
          channel: {
            title: "$profile.title",
            thumbnail: "$profile.thumbnail",
          },
        },
      },
    ]).toArray();

    return NextResponse.json({ items });
  } catch (e) {
    console.error("Failed to fetch viewer videos:", e);
    return NextResponse.json({ detail: "Internal Server Error" }, { status: 500 });
  }
}
