import { refreshOnce } from "@/lib/auth/refresh";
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
// GUIDE-030: a page left open past the access-token lifetime (or a long PDF upload) got 401 / "HTTP 500" before.
// Now a 401 refreshes the session once and sends the same request again.
async function withRefresh(send, token) {
let res = await send(token);
if (res.status === 401) {
try {
const r = await refreshOnce();
if (r && r.access_token) res = await send(r.access_token);
} catch {
/* keep the 401: the sign-in page takes over */
}
}
return res;
}
async function jsonRequest(path, options = {}, token) {
const res = await withRefresh((t) => fetch(path, {
...options,
credentials: "include",
headers: {
"Content-Type": "application/json",
...(t && { Authorization: `Bearer ${t}` }),
...(options.headers || {}),
},
}), token);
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
const res = await withRefresh((t) => fetch(path, {
method: "POST",
credentials: "include",
headers: { Authorization: `Bearer ${t}` },
body: formData,
}), token);
if (res.status === 204) return null;
const data = await res.json().catch(() => ({}));
if (!res.ok) {
const detailStr = formatErrorDetail(data.detail) || (res.status === 413
? "The PDF is larger than the server accepts (nginx). Max 60 MB after Step 25 (see the guide, 3d)."
: res.status >= 500 ? `Server error ${res.status}: try again; if it repeats, sudo psf logs api` : null);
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
