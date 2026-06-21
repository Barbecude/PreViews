import { NextResponse } from "next/server";
import { sql } from "@/lib/neon";
import { exchangeCode } from "@/lib/youtube-oauth";
import { fetchChannelAnalytics } from "@/lib/youtube-api";
import { cookies } from "next/headers";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get("code");
  const state = searchParams.get("state");
  const error = searchParams.get("error");
  
  const protocol = request.headers.get("x-forwarded-proto") || (request.url.startsWith("https") ? "https" : "http");
  const host = request.headers.get("x-forwarded-host") || request.headers.get("host");
  const origin = host ? `${protocol}://${host}` : new URL(request.url).origin;
  const publicUrl = origin;

  if (error) return NextResponse.redirect(`${publicUrl}/?yt_oauth=error&reason=${error}`);
  if (!code || !state) return NextResponse.redirect(`${publicUrl}/?yt_oauth=error&reason=missing_params`);

  try {
    const stateDocs = await sql`SELECT * FROM oauth_states WHERE state = ${state}`;
    const stateDoc = stateDocs[0];
    if (!stateDoc) return NextResponse.redirect(`${publicUrl}/?yt_oauth=error&reason=invalid_state`);
    await sql`DELETE FROM oauth_states WHERE state = ${state}`;

    const flow = stateDoc.flow || "youtube_connect";
    const tokens = await exchangeCode(code, origin);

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

    const users = await sql`SELECT * FROM users WHERE email = ${email}`;
    let user = users[0];
    let userId = user?.user_id;

    if (user) {
      await sql`
        UPDATE users 
        SET name = ${userinfo.name || user.name}, 
            picture = ${userinfo.picture || user.picture}, 
            last_login_at = ${new Date().toISOString()}
        WHERE user_id = ${userId}
      `;
    } else {
      userId = `user_${crypto.randomUUID().replace(/-/g, "").slice(0, 12)}`;
      await sql`
        INSERT INTO users (user_id, email, name, picture, created_at, last_login_at)
        VALUES (${userId}, ${email}, ${userinfo.name}, ${userinfo.picture}, ${new Date().toISOString()}, ${new Date().toISOString()})
      `;
    }

    const sessionToken = crypto.randomUUID().replace(/-/g, "");
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7);

    await sql`
      INSERT INTO user_sessions (user_id, session_token, expires_at, created_at)
      VALUES (${userId}, ${sessionToken}, ${expiresAt.toISOString()}, ${new Date().toISOString()})
    `;

    if (flow === "youtube_connect") {
      const expiresIn = tokens.expires_in || 3600;
      const oauthExpiresAt = new Date();
      oauthExpiresAt.setSeconds(oauthExpiresAt.getSeconds() + expiresIn - 60);

      await sql`
        INSERT INTO channel_oauth (user_id, access_token, refresh_token, scope, expires_at, connected_at)
        VALUES (${userId}, ${tokens.access_token}, ${tokens.refresh_token}, ${tokens.scope}, ${oauthExpiresAt.toISOString()}, ${new Date().toISOString()})
        ON CONFLICT (user_id) DO UPDATE SET 
          access_token = EXCLUDED.access_token,
          refresh_token = EXCLUDED.refresh_token,
          scope = EXCLUDED.scope,
          expires_at = EXCLUDED.expires_at,
          connected_at = EXCLUDED.connected_at
      `;

      try {
        const { profile, videos } = await fetchChannelAnalytics(tokens.access_token);
        await sql`
          INSERT INTO channel_profiles (user_id, profile, videos, created_at, updated_at)
          VALUES (${userId}, ${JSON.stringify(profile)}, ${JSON.stringify(videos)}, ${new Date().toISOString()}, ${new Date().toISOString()})
          ON CONFLICT (user_id) DO UPDATE SET 
            profile = EXCLUDED.profile,
            videos = EXCLUDED.videos,
            updated_at = EXCLUDED.updated_at
        `;
      } catch (e: any) {
        console.error("Failed to fetch channel analytics during callback", e);
        return NextResponse.redirect(`${publicUrl}/?yt_oauth=error&reason=youtube_api_failed_or_no_channel`);
      }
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
