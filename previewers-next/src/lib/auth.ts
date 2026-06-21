import { cookies } from "next/headers";
import clientPromise from "./mongodb";

export async function getCurrentUser() {
  const cookieStore = await cookies();
  const token = cookieStore.get("session_token")?.value;

  if (!token) return null;

  try {
    const client = await clientPromise;
    const db = client.db(process.env.DB_NAME);

    const session = await db.collection("user_sessions").findOne({ session_token: token });
    if (!session) return null;

    if (new Date(session.expires_at) < new Date()) {
      return null;
    }

    const user = await db.collection("users").findOne({ user_id: session.user_id }, { projection: { _id: 0 } });
    return user;
  } catch (error) {
    console.error("Auth error:", error);
    return null;
  }
}
