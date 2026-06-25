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

async function multipartRequest(path, formData, token, method = "POST") {
  const res = await fetch(path, {
    method,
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

export async function listBanners(token, params = {}) {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== "") qs.set(k, v);
  });
  const suffix = qs.toString() ? `?${qs.toString()}` : "";
  return jsonRequest(`/api/v1/content/banners${suffix}`, {}, token);
}

export async function getBanner(token, id) {
  return jsonRequest(`/api/v1/content/banners/${id}`, {}, token);
}

export async function createBanner(token, imageFile, fields = {}) {
  const fd = new FormData();
  fd.append("image", imageFile);
  Object.entries(fields).forEach(([k, v]) => {
    if (v !== undefined && v !== null) fd.append(k, String(v));
  });
  return multipartRequest(`/api/v1/content/banners`, fd, token);
}

export async function updateBanner(token, id, payload) {
  return jsonRequest(
    `/api/v1/content/banners/${id}`,
    {
      method: "PATCH",
      body: JSON.stringify(payload),
    },
    token,
  );
}

export async function replaceBannerImage(token, id, file) {
  const fd = new FormData();
  fd.append("file", file);
  return multipartRequest(`/api/v1/content/banners/${id}/image`, fd, token);
}

export async function toggleBanner(token, id) {
  return jsonRequest(
    `/api/v1/content/banners/${id}/toggle`,
    { method: "POST" },
    token,
  );
}

export async function reorderBanner(token, id, direction) {
  return jsonRequest(
    `/api/v1/content/banners/${id}/reorder`,
    {
      method: "POST",
      body: JSON.stringify({ direction }),
    },
    token,
  );
}

export async function deleteBanner(token, id) {
  return jsonRequest(
    `/api/v1/content/banners/${id}`,
    { method: "DELETE" },
    token,
  );
}
