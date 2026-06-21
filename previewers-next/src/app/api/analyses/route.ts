import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import clientPromise from "@/lib/mongodb";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ items: [] });
  }

  try {
    const client = await clientPromise;
    const db = client.db(process.env.DB_NAME);

    const items = await db.collection("analyses")
      .find({ user_id: user.user_id }, { projection: { _id: 0 } })
      .sort({ created_at: -1 })
      .limit(50)
      .toArray();

    return NextResponse.json({ items });
  } catch (e) {
    console.error("Failed to list analyses:", e);
    return NextResponse.json({ items: [] });
  }
}
