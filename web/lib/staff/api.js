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
export async function listStaff(token, params = {}) {
const qs = new URLSearchParams();
Object.entries(params).forEach(([k, v]) => {
if (v !== undefined && v !== null && v !== "") qs.set(k, v);
});
const suffix = qs.toString() ? `?${qs.toString()}` : "";
return request(`/api/v1/staff${suffix}`, {}, token);
}
export async function getStaffDetail(token, userId) {
return request(`/api/v1/staff/${userId}`, {}, token);
}
export async function createStaff(token, payload) {
return request(
`/api/v1/staff`,
{ method: "POST", body: JSON.stringify(payload) },
token,
);
}
export async function updateStaff(token, userId, payload) {
return request(
`/api/v1/staff/${userId}`,
{ method: "PATCH", body: JSON.stringify(payload) },
token,
);
}
export async function deactivateStaff(token, userId) {
return request(
`/api/v1/staff/${userId}/deactivate`,
{ method: "POST" },
token,
);
}
export async function reactivateStaff(token, userId) {
return request(
`/api/v1/staff/${userId}/reactivate`,
{ method: "POST" },
token,
);
}
export async function resetStaffPassword(token, userId) {
return request(
`/api/v1/staff/${userId}/reset-password`,
{ method: "POST" },
token,
);
}

// GUIDE-029: IT types a password for someone (super admin; listed in PASSWORD_ADMINS when set). No forced change.
export async function setStaffPassword(token, userId, password) {
return request(
`/api/v1/staff/${userId}/set-password`,
{ method: "POST", body: JSON.stringify({ password }) },
token,
);
}

// GUIDE-022: a one-time link (SMS + WhatsApp backup) to set a new password; no temporary password to pass around.
export async function sendSetupLink(token, userId, sendSms = true) {
  const res = await request(
    `/api/v1/admin/setup-links`,
    { method: "POST", body: JSON.stringify({ user_ids: [Number(userId)], days: 3, send_sms: sendSms }) },
    token,
  );
  return res.items?.[0] || null;
}
