import { SITE } from "@/config/site";
import { api } from "@/lib/api";
import { ABOUT_PAGES } from "@/config/about-content";
import { MEMBERSHIP_CATEGORIES } from "@/config/membership";
import { SERVICES } from "@/config/services-content";

export default async function sitemap() {
  const base = SITE.url;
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
  ].map((p) => ({ url: `${base}${p}`, lastModified: now }));

  const aboutUrls = Object.keys(ABOUT_PAGES).map((s) => ({
    url: `${base}/about/${s}`,
    lastModified: now,
  }));
  const memUrls = Object.keys(MEMBERSHIP_CATEGORIES).map((s) => ({
    url: `${base}/membership/${s}`,
    lastModified: now,
  }));
  const svcUrls = Object.keys(SERVICES).map((s) => ({
    url: `${base}/services/${s}`,
    lastModified: now,
  }));

  // Dynamic — clusters, events, posts
  const [clusters, events, posts] = await Promise.all([
    api
      .clusters()
      .then((d) => d.items || [])
      .catch(() => []),
    api
      .events({ status: "all", limit: 100 })
      .then((d) => d.items || [])
      .catch(() => []),
    api
      .posts({ limit: 100 })
      .then((d) => d.items || [])
      .catch(() => []),
  ]);

  const dynUrls = [
    ...clusters.map((c) => ({
      url: `${base}/clusters/${c.slug}`,
      lastModified: now,
    })),
    ...events.map((e) => ({
      url: `${base}/events/${e.slug}`,
      lastModified: e.updated_at || now,
    })),
    ...posts.map((p) => ({
      url: `${base}/publications/${p.slug}`,
      lastModified: p.updated_at || now,
    })),
  ];

  return [...staticUrls, ...aboutUrls, ...memUrls, ...svcUrls, ...dynUrls];
}
