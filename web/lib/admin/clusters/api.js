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

// Clusters
export async function listClusters(token) {
  return jsonRequest(`/api/v1/content/clusters`, {}, token);
}
export async function getCluster(token, id) {
  return jsonRequest(`/api/v1/content/clusters/${id}`, {}, token);
}
export async function updateCluster(token, id, payload) {
  return jsonRequest(
    `/api/v1/content/clusters/${id}`,
    {
      method: "PATCH",
      body: JSON.stringify(payload),
    },
    token,
  );
}
export async function uploadClusterCover(token, id, file) {
  const fd = new FormData();
  fd.append("file", file);
  return multipartRequest(`/api/v1/content/clusters/${id}/cover`, fd, token);
}

// Leaders
export async function listLeaders(token, clusterId) {
  return jsonRequest(
    `/api/v1/content/clusters/${clusterId}/leaders`,
    {},
    token,
  );
}
export async function addLeader(token, clusterId, payload) {
  return jsonRequest(
    `/api/v1/content/clusters/${clusterId}/leaders`,
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
    token,
  );
}
export async function updateLeader(token, clusterId, leaderId, payload) {
  return jsonRequest(
    `/api/v1/content/clusters/${clusterId}/leaders/${leaderId}`,
    {
      method: "PATCH",
      body: JSON.stringify(payload),
    },
    token,
  );
}
export async function deleteLeader(token, clusterId, leaderId) {
  return jsonRequest(
    `/api/v1/content/clusters/${clusterId}/leaders/${leaderId}`,
    {
      method: "DELETE",
    },
    token,
  );
}

// Associations
export async function listAssociations(token, clusterId) {
  return jsonRequest(
    `/api/v1/content/clusters/${clusterId}/associations`,
    {},
    token,
  );
}
export async function createAssociation(token, clusterId, payload) {
  return jsonRequest(
    `/api/v1/content/clusters/${clusterId}/associations`,
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
    token,
  );
}
export async function updateAssociation(
  token,
  clusterId,
  associationId,
  payload,
) {
  return jsonRequest(
    `/api/v1/content/clusters/${clusterId}/associations/${associationId}`,
    {
      method: "PATCH",
      body: JSON.stringify(payload),
    },
    token,
  );
}
export async function deleteAssociation(token, clusterId, associationId) {
  return jsonRequest(
    `/api/v1/content/clusters/${clusterId}/associations/${associationId}`,
    {
      method: "DELETE",
    },
    token,
  );
}

// Staff picker — reuses existing staff endpoint
export async function searchStaff(token, query = "") {
  const qs = query ? `?q=${encodeURIComponent(query)}&size=20` : `?size=20`;
  return jsonRequest(`/api/v1/staff${qs}`, {}, token);
}
