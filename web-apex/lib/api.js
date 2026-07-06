import { SITE } from "@/config/site";

/** Base fetch wrapper for /api/v1/public/*. Handles JSON, retries, timeouts. */
async function apiFetch(
  path,
  { method = "GET", body, timeout = 12000, revalidate, tags } = {},
) {
  const url = `${SITE.apiBase}${path}`;
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeout);

  try {
    const res = await fetch(url, {
      method,
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: ctrl.signal,
      // Next.js cache hints
      next: revalidate !== undefined ? { revalidate, tags } : undefined,
    });
    if (!res.ok) {
      const errBody = await res.json().catch(() => ({}));
      const e = new Error(errBody.detail || `HTTP ${res.status}`);
      e.status = res.status;
      e.body = errBody;
      throw e;
    }
    return await res.json();
  } finally {
    clearTimeout(t);
  }
}

// -------------------------------------------------------------
// Public endpoints — each function pinned to one resource
// -------------------------------------------------------------

export const api = {
  // Announcements (Kwibuka top bar)
  activeAnnouncement: () =>
    apiFetch("/api/v1/public/announcements/active", {
      revalidate: 60,
      tags: ["announcement"],
    }),

  // Banners (homepage hero slides)
  banners: (placement = "homepage_hero") =>
    apiFetch(`/api/v1/public/banners?placement=${placement}`, {
      revalidate: 300,
      tags: ["banners"],
    }),

  // Stats overview
  statsOverview: () =>
    apiFetch("/api/v1/public/stats/overview", {
      revalidate: 3600,
      tags: ["stats"],
    }),

  // Clusters
  clusters: () =>
    apiFetch("/api/v1/public/clusters", {
      revalidate: 300,
      tags: ["clusters"],
    }),
  cluster: (slug) =>
    apiFetch(`/api/v1/public/clusters/${slug}`, {
      revalidate: 300,
      tags: [`cluster-${slug}`],
    }),

  // Posts / news
  // posts
  posts: ({ category, limit = 10, order } = {}) => {
    const qs = new URLSearchParams();
    if (category) qs.set("category", category);
    if (limit) qs.set("limit", String(limit));
    if (order) qs.set("order", order);
    const q = qs.toString();
    return apiFetch(`/api/v1/public/posts${q ? `?${q}` : ""}`, {
      revalidate: 300,
      tags: ["posts"],
    });
  },
  post: (slug) =>
    apiFetch(`/api/v1/public/posts/${slug}`, {
      revalidate: 300,
      tags: [`post-${slug}`],
    }),

  // inbox
  submitInbox: (payload) =>
    apiFetch("/api/v1/public/inbox/contact", { method: "POST", body: payload }),

  // Events
  events: ({ status = "upcoming", limit = 6 } = {}) => {
    const qs = new URLSearchParams({ status, limit: String(limit) });
    return apiFetch(`/api/v1/public/events?${qs.toString()}`, {
      revalidate: 300,
      tags: ["events"],
    });
  },
  event: (slug) =>
    apiFetch(`/api/v1/public/events/${slug}`, { revalidate: 300 }),

  // Partners
  partners: (placement = "homepage") =>
    apiFetch(`/api/v1/public/partners?placement=${placement}`, {
      revalidate: 3600,
      tags: ["partners"],
    }),

  // Testimonials
  testimonials: (limit = 10) =>
    apiFetch(`/api/v1/public/testimonials?limit=${limit}`, {
      revalidate: 600,
      tags: ["testimonials"],
    }),

  // Newsletter
  subscribeNewsletter: (payload) =>
    apiFetch("/api/v1/public/newsletter/subscribe", {
      method: "POST",
      body: payload,
    }),

  // Inbox (contact / feedback submit)
  submitInbox: (payload) =>
    apiFetch("/api/v1/public/inbox/contact", { method: "POST", body: payload }),

  // Galleries
  galleries: ({ limit = 12 } = {}) =>
    apiFetch(`/api/v1/public/galleries?limit=${limit}`, { revalidate: 600 }),

  // In the `api` object literal:
  requestClusterAssociations: (slug, payload) =>
    apiFetch(`/api/v1/public/clusters/${slug}/request-associations`, {
      method: "POST",
      body: payload,
    }),

  events: ({ status = "upcoming", limit = 20, eventType, series } = {}) => {
    const qs = new URLSearchParams({ status, limit: String(limit) });
    if (eventType) qs.set("event_type", eventType);
    if (series) qs.set("series", series);
    return apiFetch(`/api/v1/public/events?${qs.toString()}`, {
      revalidate: 300,
      tags: ["events"],
    });
  },

  tradeMissions: ({ status } = {}) => {
    const qs = new URLSearchParams();
    if (status) qs.set("status", status);
    const q = qs.toString();
    return apiFetch(`/api/v1/public/trade-missions${q ? `?${q}` : ""}`, {
      revalidate: 300,
      tags: ["trade-missions"],
    });
  },
  tradeMission: (slug) =>
    apiFetch(`/api/v1/public/trade-missions/${slug}`, {
      revalidate: 300,
      tags: [`trade-mission-${slug}`],
    }),

  registerTradeMissionInterest: (slug, payload) =>
    apiFetch(`/api/v1/public/trade-missions/${slug}/register-interest`, {
      method: "POST",
      body: payload,
    }),

  // posts
  posts: ({ category, limit = 10, order } = {}) => {
    const qs = new URLSearchParams();
    if (category) qs.set("category", category);
    if (limit) qs.set("limit", String(limit));
    if (order) qs.set("order", order);
    const q = qs.toString();
    return apiFetch(`/api/v1/public/posts${q ? `?${q}` : ""}`, {
      revalidate: 300,
      tags: ["posts"],
    });
  },
  post: (slug) =>
    apiFetch(`/api/v1/public/posts/${slug}`, {
      revalidate: 300,
      tags: [`post-${slug}`],
    }),

  // inbox
  submitInbox: (payload) =>
    apiFetch("/api/v1/public/inbox/contact", { method: "POST", body: payload }),
};
