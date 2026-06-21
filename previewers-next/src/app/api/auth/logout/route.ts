import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import clientPromise from "@/lib/mongodb";

export async function POST() {
  const cookieStore = await cookies();
  const token = cookieStore.get("session_token")?.value;

  if (token) {
    try {
      const client = await clientPromise;
      const db = client.db(process.env.DB_NAME);
      await db.collection("user_sessions").deleteOne({ session_token: token });
    } catch (e) {
      console.error("Logout failed:", e);
    }
  }

  const response = NextResponse.json({ ok: true });
  response.cookies.delete("session_token");
  return response;
}
