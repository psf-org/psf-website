"use client";

import { useCallback } from "react";
import { useAuth } from "@/lib/auth/context";

function detailText(detail, status) {
  if (!detail) return `Request failed (${status})`;
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) return detail.map((d) => `${(d.loc || []).slice(1).join(".") || "field"}: ${d.msg}`).join("; ");
  if (detail.message) return detail.message;
  return JSON.stringify(detail);
}

export class ApiError extends Error {
  constructor(status, body) {
    super(detailText(body?.detail, status));
    this.status = status;
    this.body = body;
  }
}

async function call(path, { method = "GET", body, token, form } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined && !form) headers["Content-Type"] = "application/json";
  const res = await fetch(path.startsWith("/") ? path : `/api/v1/${path}`, {
    method,
    headers,
    credentials: "include",
    body: form || (body !== undefined ? JSON.stringify(body) : undefined),
  });
  if (res.status === 204) return null;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, data);
  return data;
}

export function useApi() {
  const { accessToken, renewToken } = useAuth();
  return useCallback(
    async (path, opts = {}) => {
      try {
        return await call(path, { ...opts, token: accessToken });
      } catch (e) {
        if (e.status !== 401 || !renewToken) throw e;
        const fresh = await renewToken();
        if (!fresh) throw e;
        return call(path, { ...opts, token: fresh });
      }
    },
    [accessToken, renewToken],
  );
}

export const fmtBytes = (b) => {
  if (!b && b !== 0) return "–";
  const u = ["B", "KB", "MB", "GB", "TB"];
  let i = 0;
  let v = b;
  while (v >= 1024 && i < u.length - 1) {
    v /= 1024;
    i += 1;
  }
  return `${v.toFixed(v >= 100 || i === 0 ? 0 : 1)} ${u[i]}`;
};

export const fmtDate = (d, opts = { day: "numeric", month: "short", year: "numeric" }) =>
  d ? new Date(d.length === 10 ? `${d}T12:00:00` : d).toLocaleDateString("en-GB", opts) : "–";

export const fmtDateTime = (d) =>
  d ? new Date(d).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "–";

export const initials = (name = "") =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join("").toUpperCase() || "?";
