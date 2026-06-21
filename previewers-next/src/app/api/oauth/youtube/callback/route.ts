import { NextResponse } from "next/server";
import clientPromise from "@/lib/mongodb";
import { exchangeCode } from "@/lib/youtube-oauth";
import { cookies } from "next/headers";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get("code");
  const state = searchParams.get("state");
  const error = searchParams.get("error");
  
  const publicUrl = process.env.APP_PUBLIC_URL?.replace(/\/$/, "") || "";

  if (error) return NextResponse.redirect(`${publicUrl}/?yt_oauth=error&reason=${error}`);
  if (!code || !state) return NextResponse.redirect(`${publicUrl}/?yt_oauth=error&reason=missing_params`);

  try {
    const client = await clientPromise;
    const db = client.db(process.env.DB_NAME);

    const stateDoc = await db.collection("oauth_states").findOne({ state });
    if (!stateDoc) return NextResponse.redirect(`${publicUrl}/?yt_oauth=error&reason=invalid_state`);
    await db.collection("oauth_states").deleteMany({ state });

    const flow = stateDoc.flow || "youtube_connect";
    const tokens = await exchangeCode(code);

    let userinfo: any = null;
    if (flow === "google_login" || tokens.id_token) {
      const uiResp = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
        headers: { Authorization: `Bearer ${tokens.access_token}` },
      });
      if (!uiResp.ok) return NextResponse.redirect(`${publicUrl}/?yt_oauth=error&reason=userinfo_failed`);
      userinfo = await uiResp.json();
    }

    const email = userinfo?.email;
    if (!email) return NextResponse.redirect(`${publicUrl}/?yt_oauth=error&reason=no_email`);

    let user = await db.collection("users").findOne({ email });
    let userId = user?.user_id;

    if (user) {
      await db.collection("users").updateOne(
        { user_id: userId },
        {
          $set: {
            name: userinfo.name || user.name,
            picture: userinfo.picture || user.picture,
            last_login_at: new Date().toISOString(),
          },
        }
      );
    } else {
      userId = `user_${crypto.randomUUID().replace(/-/g, "").slice(0, 12)}`;
      await db.collection("users").insertOne({
        user_id: userId,
        email,
        name: userinfo.name,
        picture: userinfo.picture,
        created_at: new Date().toISOString(),
        last_login_at: new Date().toISOString(),
      });
    }

    const sessionToken = crypto.randomUUID().replace(/-/g, "");
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7);

    await db.collection("user_sessions").insertOne({
      user_id: userId,
      session_token: sessionToken,
      expires_at: expiresAt.toISOString(),
      created_at: new Date().toISOString(),
    });

    if (flow === "youtube_connect") {
      const expiresIn = tokens.expires_in || 3600;
      const oauthExpiresAt = new Date();
      oauthExpiresAt.setSeconds(oauthExpiresAt.getSeconds() + expiresIn - 60);

      await db.collection("channel_oauth").updateOne(
        { user_id: userId },
        {
          $set: {
            user_id: userId,
            access_token: tokens.access_token,
            refresh_token: tokens.refresh_token,
            scope: tokens.scope,
            expires_at: oauthExpiresAt.toISOString(),
            connected_at: new Date().toISOString(),
          },
        },
        { upsert: true }
      );

      // Note: fetching YouTube profile should ideally happen asynchronously
      // For now, we will skip profile fetching in this route to keep it fast, 
      // or we can implement a separate profile build endpoint.
    }

    const response = NextResponse.redirect(`${publicUrl}/?${flow === "google_login" ? "google_login" : "yt_oauth"}=success#session_id=${sessionToken}`);
    
    // Setup cookie
    const cookieStore = await cookies();
    cookieStore.set({
      name: "session_token",
      value: sessionToken,
      httpOnly: true,
      secure: false, // For local dev it's ok, should be true in prod
      sameSite: "lax",
      path: "/",
      maxAge: 7 * 24 * 3600,
    });

    return response;
  } catch (e) {
    console.error("OAuth Callback failed:", e);
    return NextResponse.redirect(`${publicUrl}/?yt_oauth=error&reason=exception`);
  }
}
