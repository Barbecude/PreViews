export const GOOGLE_LOGIN_SCOPES = [
  "openid",
  "https://www.googleapis.com/auth/userinfo.email",
  "https://www.googleapis.com/auth/userinfo.profile",
];

export const YOUTUBE_SCOPES = [
  "openid",
  "https://www.googleapis.com/auth/userinfo.email",
  "https://www.googleapis.com/auth/userinfo.profile",
  "https://www.googleapis.com/auth/youtube.readonly",
  "https://www.googleapis.com/auth/yt-analytics.readonly",
];

export function buildAuthUrl(state: string, scopes: string[] = YOUTUBE_SCOPES, origin?: string): string {
  const clientId = process.env.GOOGLE_OAUTH_CLIENT_ID;
  const baseUrl = origin || process.env.APP_PUBLIC_URL?.replace(/\/$/, "") || "http://localhost:3000";
  const redirectUri = `${baseUrl}/api/oauth/youtube/callback`;
  
  if (!clientId) throw new Error("GOOGLE_OAUTH_CLIENT_ID is not configured");

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: scopes.join(" "),
    state: state,
    access_type: "offline",
    prompt: "consent",
  });

  return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
}

export async function exchangeCode(code: string, origin?: string) {
  const clientId = process.env.GOOGLE_OAUTH_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_OAUTH_CLIENT_SECRET;
  const baseUrl = origin || process.env.APP_PUBLIC_URL?.replace(/\/$/, "") || "http://localhost:3000";
  const redirectUri = `${baseUrl}/api/oauth/youtube/callback`;

  if (!clientId || !clientSecret) throw new Error("Missing OAuth credentials");

  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      code,
      grant_type: "authorization_code",
      redirect_uri: redirectUri,
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Token exchange failed: ${errorText}`);
  }

  return response.json();
}

