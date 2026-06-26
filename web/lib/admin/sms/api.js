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

export async function listSmsCampaigns(token, params = {}) {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== "") qs.set(k, v);
  });
  const suffix = qs.toString() ? `?${qs.toString()}` : "";
  return jsonRequest(`/api/v1/admin/sms${suffix}`, {}, token);
}

export async function getSmsCampaign(token, id) {
  return jsonRequest(`/api/v1/admin/sms/${id}`, {}, token);
}

export async function previewSmsCampaign(token, payload) {
  return jsonRequest(
    `/api/v1/admin/sms/preview`,
    { method: "POST", body: JSON.stringify(payload) },
    token,
  );
}

export async function createSmsCampaign(token, payload) {
  return jsonRequest(
    `/api/v1/admin/sms`,
    { method: "POST", body: JSON.stringify(payload) },
    token,
  );
}

export async function sendSmsCampaign(token, id) {
  return jsonRequest(
    `/api/v1/admin/sms/${id}/send`,
    {
      method: "POST",
      body: JSON.stringify({ confirm: true }),
    },
    token,
  );
}

export async function deleteSmsCampaign(token, id) {
  return jsonRequest(`/api/v1/admin/sms/${id}`, { method: "DELETE" }, token);
}
