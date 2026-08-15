const BASE = "/api/v1/admin/connect";

async function req(token, path, options = {}) {
  const res = await fetch(`${BASE}${path}`, {
    ...options,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      ...(options.headers || {}),
    },
  });
  if (res.status === 204) return null;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const detail =
      typeof data.detail === "string"
        ? data.detail
        : data.detail?.message || `HTTP ${res.status}`;
    const err = new Error(detail);
    err.status = res.status;
    err.body = data;
    throw err;
  }
  return data;
}

const qs = (params) => {
  const s = new URLSearchParams();
  Object.entries(params || {}).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== "") s.set(k, String(v));
  });
  const str = s.toString();
  return str ? `?${str}` : "";
};

export const getStats = (t) => req(t, "/stats");
export const getSectors = (t) => req(t, "/sectors");

export const listProfiles = (t, params) => req(t, `/profiles${qs(params)}`);
export const getProfile = (t, slug) => req(t, `/profiles/${slug}`);
export const addProfile = (t, payload) =>
  req(t, "/profiles", { method: "POST", body: JSON.stringify(payload) });
export const setProfileStatus = (t, id, payload) =>
  req(t, `/profiles/${id}/status`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
export const editProfile = (t, id, payload) =>
  req(t, `/profiles/${id}`, { method: "PATCH", body: JSON.stringify(payload) });

export const listRequests = (t, params) => req(t, `/requests${qs(params)}`);
export const checkAvailability = (t, params) =>
  req(t, `/availability${qs(params)}`);
export const scheduleMeeting = (t, requestId, payload) =>
  req(t, `/requests/${requestId}/schedule`, {
    method: "POST",
    body: JSON.stringify(payload),
  });

export const listMeetings = (t, params) => req(t, `/meetings${qs(params)}`);
export const updateMeeting = (t, id, payload) =>
  req(t, `/meetings/${id}`, { method: "PATCH", body: JSON.stringify(payload) });

export const listVenues = (t) => req(t, "/venues");
export const createVenue = (t, payload) =>
  req(t, "/venues", { method: "POST", body: JSON.stringify(payload) });
export const updateVenue = (t, id, payload) =>
  req(t, `/venues/${id}`, { method: "PATCH", body: JSON.stringify(payload) });

export const listFacilitators = (t) => req(t, "/facilitators");
