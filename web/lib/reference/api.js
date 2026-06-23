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

// Departments
export async function listDepartments(token) {
  return request("/api/v1/departments", {}, token);
}
export async function getDepartment(token, code) {
  return request(`/api/v1/departments/${code}`, {}, token);
}
export async function createDepartment(token, payload) {
  return request(
    "/api/v1/departments",
    { method: "POST", body: JSON.stringify(payload) },
    token,
  );
}
export async function updateDepartment(token, code, payload) {
  return request(
    `/api/v1/departments/${code}`,
    { method: "PATCH", body: JSON.stringify(payload) },
    token,
  );
}
export async function toggleDepartment(token, code) {
  return request(
    `/api/v1/departments/${code}/toggle`,
    { method: "POST" },
    token,
  );
}

// Positions
export async function listPositions(token, params = {}) {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v) qs.set(k, v);
  });
  const suffix = qs.toString() ? `?${qs.toString()}` : "";
  return request(`/api/v1/positions${suffix}`, {}, token);
}
export async function getPosition(token, code) {
  return request(`/api/v1/positions/${code}`, {}, token);
}
export async function createPosition(token, payload) {
  return request(
    "/api/v1/positions",
    { method: "POST", body: JSON.stringify(payload) },
    token,
  );
}
export async function updatePosition(token, code, payload) {
  return request(
    `/api/v1/positions/${code}`,
    { method: "PATCH", body: JSON.stringify(payload) },
    token,
  );
}
export async function togglePosition(token, code) {
  return request(`/api/v1/positions/${code}/toggle`, { method: "POST" }, token);
}
