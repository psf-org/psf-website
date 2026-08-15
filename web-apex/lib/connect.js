"use client";

import { SITE } from "@/config/site";

const BASE = `${(SITE.apiBase || "").replace(/\/$/, "")}/api/v1/public/connect`;

async function req(path, options = {}) {
  const res = await fetch(`${BASE}${path}`, {
    ...options,
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const detail =
      typeof data.detail === "string"
        ? data.detail
        : data.detail?.message || `Request failed (${res.status})`;
    const err = new Error(detail);
    err.status = res.status;
    err.body = data;
    throw err;
  }
  return data;
}

// ---- Local identity -------------------------------------------------------
// A profile's manage_token is its credential — there are no passwords, because
// most businesses in this directory have a phone but no email. We keep it in
// localStorage so someone can register once and request meetings freely.
const TOKEN_KEY = "psf_connect_token";
const ID_KEY = "psf_connect_profile_id";
const NAME_KEY = "psf_connect_name";

export function saveIdentity({ manage_token, profile_id, display_name }) {
  try {
    if (manage_token) localStorage.setItem(TOKEN_KEY, manage_token);
    if (profile_id) localStorage.setItem(ID_KEY, String(profile_id));
    if (display_name) localStorage.setItem(NAME_KEY, display_name);
  } catch {}
}

export function getIdentity() {
  try {
    const token = localStorage.getItem(TOKEN_KEY);
    const id = localStorage.getItem(ID_KEY);
    const name = localStorage.getItem(NAME_KEY);
    return {
      token: token || null,
      profileId: id ? Number(id) : null,
      name: name || null,
    };
  } catch {
    return { token: null, profileId: null, name: null };
  }
}

export function clearIdentity() {
  try {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(ID_KEY);
    localStorage.removeItem(NAME_KEY);
  } catch {}
}

// ---- Calls ----------------------------------------------------------------
export const connectApi = {
  register: (payload) =>
    req("/profiles", { method: "POST", body: JSON.stringify(payload) }),

  createRequest: (payload) =>
    req("/requests", { method: "POST", body: JSON.stringify(payload) }),

  viewRequest: (token) => req(`/respond/${token}`),

  respond: (token, payload) =>
    req(`/respond/${token}`, { method: "POST", body: JSON.stringify(payload) }),

  manage: (token) => req(`/manage/${token}`),

  updateProfile: (token, payload) =>
    req(`/manage/${token}`, { method: "PATCH", body: JSON.stringify(payload) }),

  venues: () => req("/venues"),
};
