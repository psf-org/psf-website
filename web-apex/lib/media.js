export function resolveMediaUrl(path) {
  if (!path || typeof path !== "string") return null;
  if (/^https?:\/\//.test(path)) return path;
  return path.startsWith("/") ? path : `/${path}`;
}

export function resolveMarkdownMedia(markdown) {
  return typeof markdown === "string" ? markdown : "";
}
