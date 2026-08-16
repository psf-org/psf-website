import { SITE } from "@/config/site";
import { api } from "@/lib/api";

export default async function sitemap() {
  const base = SITE.url || "https://psf.org.rw";
  const now = new Date().toISOString();

  const staticUrls = [
    "/",
    "/about",
    "/clusters",
    "/membership",
    "/services",
    "/events",
    "/events/exhibitions",
    "/events/ritf-expo",
    "/events/gbf",
    "/events/calendar",
    "/leadership",
    "/leadership/psf-board",
    "/leadership/psf-management",
    "/leadership/staff-members",
    "/publications",
    "/booking",
    "/booking/appointment",
    "/contact",
    "/feedback",
    "/privacy",
    "/terms",
  ].map((p) => ({
    url: `${base}${p}`,
    lastModified: now,
    changeFrequency: "weekly",
    priority: p === "/" ? 1 : 0.7,
  }));

  // Dynamic routes — best effort, silently skip on failure
  const dyn = [];
  const safeFetch = async (fn, mapper) => {
    try {
      const items = (await fn())?.items || [];
      dyn.push(...items.map(mapper));
    } catch {
      /* skip */
    }
  };

  await Promise.all([
    safeFetch(
      () => api.clusters(),
      (c) => ({
        url: `${base}/clusters/${c.slug}`,
        lastModified: now,
        changeFrequency: "monthly",
        priority: 0.6,
      }),
    ),
    safeFetch(
      () => api.events({ status: "all", limit: 100 }),
      (e) => ({
        url: `${base}/events/${e.slug}`,
        lastModified: e.updated_at || e.updatedAt || now,
        changeFrequency: "monthly",
        priority: 0.5,
      }),
    ),
    safeFetch(
      () => api.posts({ limit: 100 }),
      (p) => ({
        url: `${base}/publications/${p.slug}`,
        lastModified: p.updated_at || p.updatedAt || now,
        changeFrequency: "monthly",
        priority: 0.5,
      }),
    ),
  ]);

  return [...staticUrls, ...dyn];
}
