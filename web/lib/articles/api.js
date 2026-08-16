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

async function request(path, options = {}, accessToken) {
  const res = await fetch(path, {
    ...options,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...(accessToken && { Authorization: `Bearer ${accessToken}` }),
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

export async function listArticleCategories(token) {
  return request("/api/v1/content/article-categories", {}, token);
}

export async function listArticles(token, params = {}) {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== "") qs.set(k, v);
  });
  const suffix = qs.toString() ? `?${qs.toString()}` : "";
  return request(`/api/v1/content/articles${suffix}`, {}, token);
}

export async function getArticle(token, articleId) {
  return request(`/api/v1/content/articles/${articleId}`, {}, token);
}

export async function createArticle(token, payload) {
  return request(
    `/api/v1/content/articles`,
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
    token,
  );
}

export async function updateArticle(token, articleId, payload) {
  return request(
    `/api/v1/content/articles/${articleId}`,
    {
      method: "PATCH",
      body: JSON.stringify(payload),
    },
    token,
  );
}

export async function changeArticleStatus(token, articleId, targetStatus) {
  return request(
    `/api/v1/content/articles/${articleId}/status`,
    {
      method: "POST",
      body: JSON.stringify({ target_status: targetStatus }),
    },
    token,
  );
}

export async function uploadArticleCover(token, articleId, file) {
  const formData = new FormData();
  formData.append("file", file);
  const res = await fetch(`/api/v1/content/articles/${articleId}/cover-image`, {
    method: "POST",
    credentials: "include",
    headers: { Authorization: `Bearer ${token}` },
    body: formData,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(
      formatErrorDetail(data.detail) || `HTTP ${res.status}`,
    );
    err.status = res.status;
    err.body = data;
    throw err;
  }
  return data;
}

export async function uploadBodyImage(token, file) {
  const formData = new FormData();
  formData.append("file", file);
  const res = await fetch(`/api/v1/content/articles/body-image`, {
    method: "POST",
    credentials: "include",
    headers: { Authorization: `Bearer ${token}` },
    body: formData,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(
      formatErrorDetail(data.detail) || `HTTP ${res.status}`,
    );
    err.status = res.status;
    err.body = data;
    throw err;
  }
  return data; // { url, width, height, size_bytes }
}

export async function deleteArticle(token, articleId) {
  const res = await fetch(`/api/v1/content/articles/${articleId}`, {
    method: "DELETE",
    credentials: "include",
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    const err = new Error(
      formatErrorDetail(data.detail) || `HTTP ${res.status}`,
    );
    err.status = res.status;
    err.body = data;
    throw err;
  }
  return null;
}
