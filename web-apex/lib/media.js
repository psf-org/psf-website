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

/**
 * Rewrites relative /uploads/ image paths inside a markdown string to absolute
 * API-origin URLs, so images embedded in markdown load on the public site.
 */
export function resolveMarkdownMedia(markdown) {
  if (!markdown || typeof markdown !== "string") return markdown || "";
  const base = (SITE.apiBase || "").replace(/\/$/, "");
  if (!base) return markdown;
  return markdown
    .replace(/\]\((\/uploads\/[^)\s]+)\)/g, (_m, p) => `](${base}${p})`)
    .replace(
      /(src|href)=["'](\/uploads\/[^"']+)["']/g,
      (_m, attr, p) => `${attr}="${base}${p}"`,
    );
}
