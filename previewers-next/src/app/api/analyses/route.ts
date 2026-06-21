import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { sql } from "@/lib/neon";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ items: [] });
  }

  try {
    const items = await sql`
      SELECT * FROM analyses 
      WHERE user_id = ${user.user_id} 
      ORDER BY created_at DESC 
      LIMIT 50
    `;

    return NextResponse.json({ items });
  } catch (e) {
    console.error("Failed to list analyses:", e);
    return NextResponse.json({ items: [] });
  }
}
