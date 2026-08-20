const BASE = "/api/v1";

async function req(token, path) {
  const res = await fetch(`${BASE}${path}`, {
    headers: { Authorization: `Bearer ${token}` },
    credentials: "include",
  });
  if (!res.ok) {
    const err = new Error(`HTTP ${res.status}`);
    err.status = res.status;
    try {
      err.body = await res.json();
    } catch {}
    throw err;
  }
  return res.json();
}

export function fetchLookups(token) {
  return req(token, "/lookups");
}
