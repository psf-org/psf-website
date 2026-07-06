import { SITE } from "@/config/site";

/**
 * Resolves a stored media path to a fully-qualified URL.
 * - Absolute URLs (http/https) are returned as-is.
 * - App-relative paths (/uploads/...) are prefixed with the API base,
 *   because uploaded files are served by the API, not by web-apex.
 */
export function resolveMediaUrl(path) {
  if (!path || typeof path !== "string") return null;
  if (path.startsWith("http://") || path.startsWith("https://")) return path;

  const base = (SITE.apiBase || "").replace(/\/$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  return base ? `${base}${rel}` : rel;
}
