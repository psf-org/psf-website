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

export async function listAllPrivileges(token) {
  return jsonRequest(`/api/v1/admin/privileges`, {}, token);
}

export async function listRoles(token) {
  return jsonRequest(`/api/v1/admin/roles`, {}, token);
}

export async function getRole(token, roleCode) {
  return jsonRequest(`/api/v1/admin/roles/${roleCode}`, {}, token);
}

export async function createRole(token, payload) {
  return jsonRequest(
    `/api/v1/admin/roles`,
    { method: "POST", body: JSON.stringify(payload) },
    token,
  );
}

export async function updateRoleMetadata(token, roleCode, payload) {
  return jsonRequest(
    `/api/v1/admin/roles/${roleCode}`,
    { method: "PATCH", body: JSON.stringify(payload) },
    token,
  );
}

export async function replaceRolePrivileges(token, roleCode, privilegeCodes) {
  return jsonRequest(
    `/api/v1/admin/roles/${roleCode}/privileges`,
    {
      method: "PUT",
      body: JSON.stringify({ privilege_codes: privilegeCodes }),
    },
    token,
  );
}

export async function deleteRole(token, roleCode) {
  return jsonRequest(
    `/api/v1/admin/roles/${roleCode}`,
    { method: "DELETE" },
    token,
  );
}
