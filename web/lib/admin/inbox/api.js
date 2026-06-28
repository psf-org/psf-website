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

export async function listInbox(token, params = {}) {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== "") qs.set(k, v);
  });
  const suffix = qs.toString() ? `?${qs.toString()}` : "";
  return jsonRequest(`/api/v1/admin/inbox${suffix}`, {}, token);
}

export async function getInboxMessage(token, id) {
  return jsonRequest(`/api/v1/admin/inbox/${id}`, {}, token);
}

export async function updateInboxMessage(token, id, payload) {
  return jsonRequest(
    `/api/v1/admin/inbox/${id}`,
    { method: "PATCH", body: JSON.stringify(payload) },
    token,
  );
}

export async function respondToMessage(token, id, payload) {
  return jsonRequest(
    `/api/v1/admin/inbox/${id}/respond`,
    { method: "POST", body: JSON.stringify(payload) },
    token,
  );
}

export async function toggleTestimonialApproval(
  token,
  id,
  approved,
  displayText = null,
) {
  return jsonRequest(
    `/api/v1/admin/inbox/${id}/testimonial-approval`,
    {
      method: "POST",
      body: JSON.stringify({ approved, display_text: displayText }),
    },
    token,
  );
}

export async function deleteInboxMessage(token, id) {
  return jsonRequest(`/api/v1/admin/inbox/${id}`, { method: "DELETE" }, token);
}
