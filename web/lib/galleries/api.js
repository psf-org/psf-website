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

export async function listGalleries(token, params = {}) {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v) qs.set(k, v);
  });
  const suffix = qs.toString() ? `?${qs.toString()}` : "";
  return jsonRequest(`/api/v1/content/galleries${suffix}`, {}, token);
}

export async function getGallery(token, id) {
  return jsonRequest(`/api/v1/content/galleries/${id}`, {}, token);
}

export async function createGallery(token, payload) {
  return jsonRequest(
    `/api/v1/content/galleries`,
    { method: "POST", body: JSON.stringify(payload) },
    token,
  );
}

export async function updateGallery(token, id, payload) {
  return jsonRequest(
    `/api/v1/content/galleries/${id}`,
    { method: "PATCH", body: JSON.stringify(payload) },
    token,
  );
}

export async function uploadGalleryItems(token, galleryId, files) {
  const fd = new FormData();
  for (const f of files) fd.append("files", f);
  return multipartRequest(
    `/api/v1/content/galleries/${galleryId}/items`,
    fd,
    token,
  );
}

export async function updateGalleryItem(token, itemId, payload) {
  return jsonRequest(
    `/api/v1/content/galleries/items/${itemId}`,
    { method: "PATCH", body: JSON.stringify(payload) },
    token,
  );
}

export async function deleteGalleryItem(token, itemId) {
  return jsonRequest(
    `/api/v1/content/galleries/items/${itemId}`,
    { method: "DELETE" },
    token,
  );
}

export async function changeGalleryStatus(token, id, target) {
  return jsonRequest(
    `/api/v1/content/galleries/${id}/status`,
    {
      method: "POST",
      body: JSON.stringify({ target_status: target }),
    },
    token,
  );
}

export async function deleteGallery(token, id) {
  return jsonRequest(
    `/api/v1/content/galleries/${id}`,
    { method: "DELETE" },
    token,
  );
}
