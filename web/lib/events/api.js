function formatErrorDetail(detail) {
  if (!detail) return null;
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) {
    return detail
      .map((d) => {
        const field = Array.isArray(d.loc) ? d.loc.slice(1).join(".") : "field";
        return `${field}: ${d.msg || "invalid"}`;
      })
      .join("; ");
  }
  return JSON.stringify(detail);
}

async function jsonRequest(path, options = {}, token) {
  const res = await fetch(path, {
    ...options,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...(token && { Authorization: `Bearer ${token}` }),
      ...(options.headers || {}),
    },
  });
  if (res.status === 204) return null;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const detailStr = formatErrorDetail(data.detail);
    const err = new Error(detailStr || `HTTP ${res.status}`);
    err.status = res.status;
    err.body = { ...data, detail: detailStr };
    throw err;
  }
  return data;
}

async function multipartRequest(path, formData, token) {
  const res = await fetch(path, {
    method: "POST",
    credentials: "include",
    headers: { Authorization: `Bearer ${token}` },
    body: formData,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const detailStr = formatErrorDetail(data.detail);
    const err = new Error(detailStr || `HTTP ${res.status}`);
    err.status = res.status;
    err.body = { ...data, detail: detailStr };
    throw err;
  }
  return data;
}

export async function listEvents(token, params = {}) {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== "") qs.set(k, v);
  });
  const suffix = qs.toString() ? `?${qs.toString()}` : "";
  return jsonRequest(`/api/v1/content/events${suffix}`, {}, token);
}

export async function getEvent(token, id) {
  return jsonRequest(`/api/v1/content/events/${id}`, {}, token);
}

export async function createEvent(token, payload) {
  return jsonRequest(
    `/api/v1/content/events`,
    { method: "POST", body: JSON.stringify(payload) },
    token,
  );
}

export async function updateEvent(token, id, payload) {
  return jsonRequest(
    `/api/v1/content/events/${id}`,
    { method: "PATCH", body: JSON.stringify(payload) },
    token,
  );
}

export async function uploadEventCover(token, id, file) {
  const fd = new FormData();
  fd.append("file", file);
  return multipartRequest(
    `/api/v1/content/events/${id}/cover-image`,
    fd,
    token,
  );
}

export async function changeEventStatus(token, id, target) {
  return jsonRequest(
    `/api/v1/content/events/${id}/status`,
    {
      method: "POST",
      body: JSON.stringify({ target_status: target }),
    },
    token,
  );
}

export async function deleteEvent(token, id) {
  return jsonRequest(
    `/api/v1/content/events/${id}`,
    { method: "DELETE" },
    token,
  );
}
