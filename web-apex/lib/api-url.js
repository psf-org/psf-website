export function apiUrl(path) {
  const p = path.startsWith("/") ? path : `/${path}`;
  if (typeof window !== "undefined") return p;
  return `${(process.env.API_INTERNAL_URL || "http://127.0.0.1:8000").replace(/\/$/, "")}${p}`;
}
