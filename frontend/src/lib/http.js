// Safe response readers — fix for "body stream already read"
// Always read the body as text first, then parse. Never call resp.json() twice.

export async function readResponse(resp) {
  const text = await resp.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { _raw: text };
  }
  if (!resp.ok) {
    const detail =
      (data && (data.detail || data.error || data._raw)) ||
      `Request failed (${resp.status})`;
    const err = new Error(typeof detail === "string" ? detail : JSON.stringify(detail));
    err.status = resp.status;
    err.body = data;
    throw err;
  }
  return data;
}

export async function postJson(url, body, opts = {}) {
  const resp = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(opts.headers || {}) },
    body: JSON.stringify(body),
    credentials: "include",
    ...opts,
  });
  return readResponse(resp);
}

export async function getJson(url, opts = {}) {
  const resp = await fetch(url, {
    method: "GET",
    credentials: "include",
    ...opts,
  });
  return readResponse(resp);
}

export async function postFormData(url, formData, opts = {}) {
  const resp = await fetch(url, {
    method: "POST",
    body: formData,
    credentials: "include",
    ...opts,
  });
  return readResponse(resp);
}
