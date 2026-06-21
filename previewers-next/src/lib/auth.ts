import { cookies } from "next/headers";
import { sql } from "./neon";

export async function getCurrentUser() {
  const cookieStore = await cookies();
  const token = cookieStore.get("session_token")?.value;

  if (!token) return null;

  try {
    const sessions = await sql`SELECT * FROM user_sessions WHERE session_token = ${token}`;
    const session = sessions[0];

    if (!session) return null;

    if (new Date(session.expires_at) < new Date()) {
      return null;
    }

    const users = await sql`SELECT * FROM users WHERE user_id = ${session.user_id}`;
    const user = users[0];

    return user || null;
  } catch (error) {
    console.error("Auth error:", error);
    return null;
  }
}
