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

export async function listNewsletters(token, params = {}) {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v) qs.set(k, v);
  });
  const suffix = qs.toString() ? `?${qs.toString()}` : "";
  return jsonRequest(`/api/v1/content/newsletters${suffix}`, {}, token);
}

export async function getNewsletter(token, id) {
  return jsonRequest(`/api/v1/content/newsletters/${id}`, {}, token);
}

export async function createNewsletter(token, fields, pdfFile) {
  const fd = new FormData();
  fd.append("pdf", pdfFile);
  Object.entries(fields).forEach(([k, v]) => {
    if (v !== undefined && v !== null) fd.append(k, String(v));
  });
  return multipartRequest(`/api/v1/content/newsletters`, fd, token);
}

export async function updateNewsletter(token, id, payload) {
  return jsonRequest(
    `/api/v1/content/newsletters/${id}`,
    {
      method: "PATCH",
      body: JSON.stringify(payload),
    },
    token,
  );
}

export async function uploadNewsletterThumbnail(token, id, file) {
  const fd = new FormData();
  fd.append("file", file);
  return multipartRequest(
    `/api/v1/content/newsletters/${id}/thumbnail`,
    fd,
    token,
  );
}

export async function replaceNewsletterPdf(token, id, file) {
  const fd = new FormData();
  fd.append("file", file);
  return multipartRequest(`/api/v1/content/newsletters/${id}/pdf`, fd, token);
}

export async function changeNewsletterStatus(token, id, target) {
  return jsonRequest(
    `/api/v1/content/newsletters/${id}/status`,
    {
      method: "POST",
      body: JSON.stringify({ target_status: target }),
    },
    token,
  );
}

export async function deleteNewsletter(token, id) {
  return jsonRequest(
    `/api/v1/content/newsletters/${id}`,
    { method: "DELETE" },
    token,
  );
}
