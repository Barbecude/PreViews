const http = require("http");

const PORT = process.env.MOCK_PORT || 8099;

function jsonResponse(res, data, status = 200) {
  res.writeHead(status, {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, X-Session-ID",
    "Access-Control-Allow-Credentials": "true",
  });
  res.end(JSON.stringify(data));
}

function timestampLabel(sec) { const m = Math.floor(sec / 60); const s = Math.floor(sec % 60); return `${m}:${s.toString().padStart(2, "0")}`; }

const MOCK_ANALYSIS = (script) => {
  const words = (script || "").split(/\s+/).filter(Boolean);
  const wordCount = words.length;
  const estDuration = Math.max(30, Math.round(wordCount * 0.35));
  const minutes = Math.floor(estDuration / 60);

  const curve = [];
  const step = Math.max(1, Math.floor(estDuration / 50));
  for (let t = 0; t <= estDuration; t += step) {
    const pct = Math.max(20, Math.round(100 - (t / estDuration) * 55 + (Math.sin(t * 0.3) * 8)));
    curve.push({ time_seconds: t, retention_percent: Math.min(100, pct) });
  }
  if (curve[curve.length - 1]?.time_seconds !== estDuration) {
    curve.push({ time_seconds: estDuration, retention_percent: 28 });
  }

  const sections = [
    { name: "Intro", start_seconds: 0, end_seconds: Math.min(30, estDuration * 0.1), score: 68, notes: "Sets up the topic but lacks a strong hook." },
    { name: "Main content", start_seconds: Math.min(30, estDuration * 0.1), end_seconds: Math.round(estDuration * 0.75), score: 72, notes: "Clear explanations, though pacing could be tighter." },
    { name: "Conclusion", start_seconds: Math.round(estDuration * 0.75), end_seconds: estDuration, score: 65, notes: "Abrupt ending; consider adding a summary." },
  ];

  const moments = [
    { timestamp_seconds: 8, timestamp_label: timestampLabel(8), severity: "high", type: "slow_hook", description: "Opening takes too long to capture attention. First 8s are critical for retention.", suggestion: "Start with a bold statement or a provocative question within the first 3 seconds." },
    { timestamp_seconds: Math.round(estDuration * 0.35), timestamp_label: timestampLabel(Math.round(estDuration * 0.35)), severity: "medium", type: "dead_zone", description: "Viewer interest dips in the middle section. Consider adding a visual change or a pattern interrupt.", suggestion: "Introduce a new angle, a quick example, or a rhetorical question at this point." },
    { timestamp_seconds: Math.round(estDuration * 0.7), timestamp_label: timestampLabel(Math.round(estDuration * 0.7)), severity: "low", type: "repetitive", description: "A concept is revisited without adding new information, causing mild redundancy." },
    { timestamp_seconds: Math.round(estDuration * 0.9), timestamp_label: timestampLabel(Math.round(estDuration * 0.9)), severity: "medium", type: "off_topic", description: "The closing drifts slightly off the core thesis, diluting the final takeaway.", suggestion: "End by circling back to the main argument with a concrete call to action." },
  ];
  if (estDuration > 60) {
    moments.push({ timestamp_seconds: Math.round(estDuration * 0.15), timestamp_label: timestampLabel(Math.round(estDuration * 0.15)), severity: "low", type: "confusing", description: "A term is introduced without definition, which may alienate newer viewers." });
  }

  const recommendations = [
    { title: "Tighten the first 10 seconds", impact: "high", priority: 1, description: "Cut any filler words or pauses in the intro. Aim for a clear, energetic opening statement within 3 seconds." },
    { title: "Add visual variety in the middle", impact: "high", priority: 2, description: "Use b-roll, text overlays, or camera angle changes to re-engage viewers during the mid-section dip." },
    { title: "End with a summary + CTA", impact: "medium", priority: 3, description: "Recap the key takeaway and tell viewers exactly what to do next (subscribe, comment, watch next)." },
    { title: "Define jargon early", impact: "medium", priority: 4, description: "If specialist terms are essential, define them in the first 30 seconds so new viewers stay on board." },
    { title: "Vary sentence rhythm", impact: "low", priority: 5, description: "Mix short punchy sentences with longer explanatory ones to keep the delivery dynamic." },
  ];

  return {
    risk_score: 5.2,
    hook_score: 62,
    pacing_score: 58,
    curiosity_score: 65,
    boredom_score: 31,
    clarity_score: 70,
    overall_score: 64,
    first_30s_retention_percent: 74,
    estimated_avg_view_duration_seconds: Math.round(estDuration * 0.55),
    estimated_video_length_seconds: estDuration,
    retention_curve: curve,
    critical_moments: moments,
    section_scores: sections,
    recommendations,
  };
};

const server = http.createServer((req, res) => {
  if (req.method === "OPTIONS") {
    res.writeHead(204, {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, X-Session-ID",
      "Access-Control-Allow-Credentials": "true",
    });
    return res.end();
  }

  const url = new URL(req.url, `http://localhost:${PORT}`);
  console.log(`  ⇨ ${req.method} ${url.pathname}`);

  // Health check
  if (req.method === "GET" && (url.pathname === "/" || url.pathname === "/api/")) {
    return jsonResponse(res, { service: "PreViewers API (mock)", version: "mock-1.0", status: "ok" });
  }

  // Auth — no user
  if (req.method === "GET" && url.pathname === "/api/auth/me") {
    return jsonResponse(res, null);
  }
  if (req.method === "POST" && url.pathname === "/api/auth/logout") {
    return jsonResponse(res, { ok: true });
  }
  if (req.method === "POST" && url.pathname === "/api/auth/session") {
    return jsonResponse(res, { ok: true });
  }

  // YouTube
  if (req.method === "GET" && url.pathname === "/api/youtube/profile") {
    const cookie = req.headers.cookie || "";
    if (cookie.includes("mock_yt_session=1")) {
      return jsonResponse(res, {
        connected: true,
        profile: {
          title: "Mock Channel Name",
          thumbnail: "https://ui-avatars.com/api/?name=Mock+Channel&background=3EA6FF&color=fff",
          subscriber_count: 12500,
          total_views: 1450000,
          video_count: 85,
          has_real_analytics: true
        },
        updated_at: new Date().toISOString()
      });
    }
    return jsonResponse(res, null);
  }
  if (req.method === "POST" && url.pathname === "/api/youtube/connect") {
    return jsonResponse(res, { channel_name: "Mock Channel", subscriber_count: 12000 });
  }
  if (req.method === "POST" && url.pathname === "/api/youtube/disconnect") {
    return jsonResponse(res, { ok: true });
  }
  if (req.method === "POST" && url.pathname === "/api/youtube/refresh") {
    return jsonResponse(res, { ok: true });
  }
  if (req.method === "GET" && url.pathname === "/api/oauth/youtube/auth") {
    return jsonResponse(res, { auth_url: "http://localhost:8099/api/oauth/youtube/mock_callback" });
  }
  if (req.method === "GET" && url.pathname === "/api/oauth/youtube/mock_callback") {
    res.writeHead(302, {
      "Set-Cookie": "mock_yt_session=1; Path=/; HttpOnly",
      "Location": "http://localhost:3000"
    });
    return res.end();
  }

  // Transcribe
  if (req.method === "POST" && url.pathname === "/api/transcribe") {
    return jsonResponse(res, {
      upload_id: "mock-upload-001",
      transcript: "This is a mock transcript of the uploaded video.",
      duration_seconds: 180,
      frame_count: 4,
      frames: [
        { index: 0, timestamp_seconds: 15, data: null },
        { index: 1, timestamp_seconds: 60, data: null },
        { index: 2, timestamp_seconds: 120, data: null },
        { index: 3, timestamp_seconds: 170, data: null },
      ],
    });
  }

  // Parse project
  if (req.method === "POST" && url.pathname === "/api/parse_project") {
    return jsonResponse(res, {
      upload_id: "mock-project-001",
      timeline: {
        total_duration_seconds: 180,
        cut_count: 24,
        avg_shot_length_seconds: 7.5,
        pacing_score: 65,
        edit_rate: 0.13,
        clip_count: 25,
      },
    });
  }

  // Analyze (unified)
  if (req.method === "POST" && url.pathname === "/api/analyze") {
    let body = "";
    req.on("data", (chunk) => { body += chunk; });
    req.on("end", () => {
      let script = "";
      try { const p = JSON.parse(body); script = p.script || ""; } catch {}
      const analysis = MOCK_ANALYSIS(script);
      return jsonResponse(res, analysis);
    });
    return;
  }

  // Waitlist
  if (req.method === "POST" && url.pathname === "/api/waitlist") {
    return jsonResponse(res, { ok: true });
  }

  jsonResponse(res, { detail: "Not found" }, 404);
});

server.listen(PORT, () => {
  console.log(`\n  Mock API server running at http://localhost:${PORT}`);
  console.log(`  Frontend: set REACT_APP_BACKEND_URL=http://localhost:${PORT}\n`);
});
