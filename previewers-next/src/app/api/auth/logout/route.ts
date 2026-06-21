import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { sql } from "@/lib/neon";

export async function POST() {
  const cookieStore = await cookies();
  const token = cookieStore.get("session_token")?.value;

  if (token) {
    try {
      await sql`DELETE FROM user_sessions WHERE session_token = ${token}`;
    } catch (e) {
      console.error("Logout failed:", e);
    }
  }

  const response = NextResponse.json({ ok: true });
  response.cookies.delete("session_token");
  return response;
}
