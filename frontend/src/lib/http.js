// Safe response readers — bulletproof against "body stream already read" issues.
// Single read of resp.text(), wrapped in try/catch, AbortController support, body once.

const inFlight = new Map(); // url → AbortController (for per-URL deduplication)

/**
 * Resolve the backend base URL. In order of priority:
 * 1. REACT_APP_BACKEND_URL env var (set at build time)
 * 2. Same origin as the frontend (for co-hosted setups)
 */
function getBackendUrl() {
  const env = import.meta.env.VITE_BACKEND_URL;
  if (env && env !== "undefined") return env.replace(/\/+$/, "");
  // Use the same hostname as frontend to avoid CORS/incognito cookie block issues
  if (typeof window !== "undefined") {
    if (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1") {
      return `http://${window.location.hostname}:8099`;
    }
    return ""; // On Vercel, backend is served on same origin
  }
  return "";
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

export function postFormData(url, formData, opts = {}) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", url, true);
    xhr.withCredentials = true;

    if (opts.onProgress && xhr.upload) {
      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable) {
          const percent = Math.round((e.loaded / e.total) * 100);
          opts.onProgress(percent, e.loaded, e.total);
        }
      };
    }

    xhr.onload = () => {
      let data = null;
      try {
        data = JSON.parse(xhr.responseText);
      } catch {
        data = { _raw: xhr.responseText };
      }
      
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(data);
      } else {
        let detail = null;
        if (data && typeof data === "object") {
          detail = data.detail || data.error || data.message || data._raw;
        }
        if (!detail || typeof detail !== "string") {
          detail = `Request failed (${xhr.status})`;
        }
        const err = new Error(detail);
        err.status = xhr.status;
        err.body = data;
        reject(err);
      }
    };

    xhr.onerror = () => {
      const err = new Error(`Network error or CORS block. The backend at ${url} may be unreachable.`);
      err.status = 0;
      reject(err);
    };

    xhr.send(formData);
  });
}
