// Safe response readers — bulletproof against "body stream already read" issues.
// Single read of resp.text(), wrapped in try/catch, AbortController support, body once.

const inFlight = new Map(); // url → AbortController (for per-URL deduplication)

/**
 * Resolve the backend base URL. In order of priority:
 * 1. REACT_APP_BACKEND_URL env var (set at build time)
 * 2. Same origin as the frontend (for co-hosted setups)
 */
function getBackendUrl() {
  const env = process.env.REACT_APP_BACKEND_URL;
  if (env && env !== "undefined") return env.replace(/\/+$/, "");
  // Fallback for local MVP: assume backend is running on port 8000
  return "http://localhost:8000";
}

export const BACKEND = getBackendUrl();

export async function readResponse(resp) {
  let text = "";
  try {
    text = await resp.text();
  } catch (e) {
    // Body unreadable — likely CORS block on error response or aborted request
    const err = new Error(
      `Server error (${resp.status}). The backend at ${resp.url || "unknown"} may be unreachable. Please retry.`
    );
    err.status = resp.status;
    err.cause = e;
    throw err;
  }

  let data = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { _raw: text };
    }
  }

  if (!resp.ok) {
    let detail = null;
    if (data && typeof data === "object") {
      detail = data.detail || data.error || data.message || data._raw;
    }
    if (!detail || typeof detail !== "string") {
      detail = `Request failed (${resp.status})`;
    }
    const err = new Error(detail);
    err.status = resp.status;
    err.body = data;
    throw err;
  }
  return data;
}

function abortPrevious(url) {
  const prev = inFlight.get(url);
  if (prev) {
    try {
      prev.abort();
    } catch {
      /* ignore */
    }
  }
  const next = new AbortController();
  inFlight.set(url, next);
  return next;
}

function clearInFlight(url, controller) {
  if (inFlight.get(url) === controller) inFlight.delete(url);
}

export async function postJson(url, body, opts = {}) {
  const ctrl = opts.signal ? null : abortPrevious(url);
  const signal = opts.signal || ctrl?.signal;
  try {
    const resp = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(opts.headers || {}) },
      body: JSON.stringify(body),
      credentials: "include",
      signal,
    });
    return await readResponse(resp);
  } finally {
    if (ctrl) clearInFlight(url, ctrl);
  }
}

export async function getJson(url, opts = {}) {
  const ctrl = opts.signal ? null : abortPrevious(url);
  const signal = opts.signal || ctrl?.signal;
  try {
    const resp = await fetch(url, {
      method: "GET",
      credentials: "include",
      signal,
    });
    return await readResponse(resp);
  } finally {
    if (ctrl) clearInFlight(url, ctrl);
  }
}

export async function postFormData(url, formData, opts = {}) {
  // Form uploads — do NOT abort previous for these (user expects each upload to complete)
  const resp = await fetch(url, {
    method: "POST",
    body: formData,
    credentials: "include",
  });
  return await readResponse(resp);
}
