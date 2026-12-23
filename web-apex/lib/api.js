import { apiUrl } from "@/lib/api-url";

/** Base fetch wrapper for /api/v1/public/*. Handles JSON, retries, timeouts. */
async function apiFetch(
  path,
  { method = "GET", body, timeout = 12000, revalidate, tags, cache } = {},
) {
  const url = apiUrl(path);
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
      cache,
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
  activeAnnouncements: () =>
    apiFetch("/api/v1/public/announcements/active-all", {
      revalidate: 60,
      tags: ["announcement"],
    }),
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
      tags: ["clusters", `cluster-${slug}`],
    }),

  // Posts / news
  posts: ({ category, limit = 12, page = 1 } = {}) => {
    const qs = new URLSearchParams();
    if (category) qs.set("category", category);
    qs.set("limit", String(Math.min(limit, 15)));
    qs.set("page", String(page));
    return apiFetch(`/api/v1/public/posts?${qs.toString()}`, {
      revalidate: 120,
      tags: ["posts"],
    });
  },
  post: (slug) =>
    apiFetch(`/api/v1/public/posts/${slug}`, {
      revalidate: 120,
      tags: ["posts", `post-${slug}`],
    }),

  // Partners
  partners: (placement = "homepage") =>
    apiFetch(`/api/v1/public/partners?placement=${placement}`, {
      revalidate: 3600,
      tags: ["partners"],
    }),

  // Testimonials — matches /public/testimonials in public_extras.py
  testimonials: (limit = 10) =>
    apiFetch(`/api/v1/public/testimonials?limit=${limit}`, {
      revalidate: 600,
      tags: ["testimonials"],
    }),

  stories: (limit = 24, testimonials = 12) =>
    apiFetch(`/api/v1/public/stories?limit=${limit}&testimonials=${testimonials}`, { revalidate: 600, tags: ["stories", "testimonials"] }),

  story: (slug) =>
    apiFetch(`/api/v1/public/stories/${encodeURIComponent(slug)}`, { revalidate: 600, tags: ["stories", `story-${slug}`] }),

  poster: (slug) => apiFetch(`/api/v1/public/posters/${encodeURIComponent(slug)}`, { revalidate: 300, tags: ["posters", `poster-${slug}`] }),

  signature: (token) => apiFetch(`/api/v1/public/signatures/${encodeURIComponent(token)}`, { cache: "no-store" }),

  staffCard: (slug) => apiFetch(`/api/v1/public/staff-cards/${encodeURIComponent(slug)}`, { cache: "no-store" }),

  verifyCard: (token) => apiFetch(`/api/v1/public/verify/${encodeURIComponent(token)}`, { cache: "no-store" }),

  // Newsletter
  subscribeNewsletter: (payload) =>
    apiFetch("/api/v1/public/newsletter/subscribe", {
      method: "POST",
      body: payload,
    }),

  // Cluster association requests
  requestClusterAssociations: (slug, payload) =>
    apiFetch(`/api/v1/public/clusters/${slug}/request-associations`, {
      method: "POST",
      body: payload,
    }),

  // Trade missions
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
      tags: ["trade-missions", `trade-mission-${slug}`],
    }),
  tradeMissionInvite: (token) =>
    apiFetch(`/api/v1/public/trade-missions/invite/${encodeURIComponent(token)}`, { cache: "no-store" }),
  registerTradeMissionInterest: ({ slug, token }, payload) =>
    apiFetch(
      token
        ? `/api/v1/public/trade-missions/invite/${encodeURIComponent(token)}/register-interest`
        : `/api/v1/public/trade-missions/${slug}/register-interest`,
      { method: "POST", body: payload },
    ),

  // Inbox (contact / feedback submit) — single definition
  submitInbox: (payload) =>
    apiFetch("/api/v1/public/inbox/contact", { method: "POST", body: payload }),

  submitSuggestion: (payload) =>
    apiFetch("/api/v1/public/inbox/suggestion", {
      method: "POST",
      body: payload,
    }),
  submitTestimonial: (payload) =>
    apiFetch("/api/v1/public/inbox/testimonial", {
      method: "POST",
      body: payload,
    }),

  newsletters: ({ limit = 6 } = {}) =>
    apiFetch(`/api/v1/public/newsletters?limit=${limit}`, {
      revalidate: 600,
      tags: ["newsletters"],
    }),
  newsletter: (slug) =>
    apiFetch(`/api/v1/public/newsletters/${slug}`, {
      revalidate: 600,
      tags: ["newsletters", `newsletter-${slug}`],
    }),

  // Step 16: feedback on an exhibition (on now or coming up)
  registerForEvent: (slug, payload) =>
    apiFetch(`/api/v1/public/events/${encodeURIComponent(slug)}/register`, { method: "POST", body: payload }),
  // GUIDE-031-Fix2: highlights (reels + social posts) and the PSF social links
  highlights: ({ limit = 9, offset = 0, event } = {}) =>
    apiFetch(`/api/v1/public/highlights?limit=${limit}&offset=${offset}${event ? `&event=${event}` : ""}`, {
      revalidate: 120,
      tags: ["highlights"],
    }),
  socials: () => apiFetch("/api/v1/public/highlights/socials", { revalidate: 600, tags: ["highlights"] }),
  highlightView: (id) => fetch(`/api/v1/public/highlights/${id}/view`, { method: "POST", keepalive: true }).catch(() => {}),

  sendExpoFeedback: (slug, payload) =>
    apiFetch(`/api/v1/public/expo-feedback/${encodeURIComponent(slug)}`, { method: "POST", body: payload }),

  requestStaffEmail: (username, payload) =>
    apiFetch(`/api/v1/public/leadership-contact/${encodeURIComponent(username)}`, { method: "POST", body: payload }),
  aiSuggest: (q) =>
    apiFetch(`/api/v1/public/ai/suggest?q=${encodeURIComponent(q)}`, { cache: "no-store", timeout: 4000 }),

  submitAiInquiry: (payload) =>
    apiFetch("/api/v1/public/ai/inquiry", { method: "POST", body: payload }),

  // Events: status upcoming | ongoing | future | past | all; kind exhibition | forum; page starts at 1.
  events: ({ status = "upcoming", eventType, series, kind, featured, limit = 50, page = 1 } = {}) => {
    const qs = new URLSearchParams({ status, limit: String(limit), page: String(page) });
    if (eventType) qs.set("event_type", eventType);
    if (series) qs.set("series", series);
    if (kind) qs.set("kind", kind);
    if (featured) qs.set("featured", "true");
    return apiFetch(`/api/v1/public/events?${qs.toString()}`, {
      revalidate: 120,
      tags: ["events"],
    });
  },
  eventRegistration: (slug) =>
    apiFetch(`/api/v1/public/events/${encodeURIComponent(slug)}/registration`, { revalidate: 60, tags: ["events", `event-${slug}`] }),
  eventPosters: (eventId) =>
    apiFetch(`/api/v1/public/posters?event_id=${Number(eventId)}`, { revalidate: 120, tags: ["posters", "events"] }),
  eventSeries: (kind) =>
    apiFetch(`/api/v1/public/event-series${kind ? `?kind=${kind}` : ""}`, { revalidate: 300, tags: ["events"] }),
  eventSeriesPage: (key, page = 1) =>
    apiFetch(`/api/v1/public/event-series/${encodeURIComponent(key)}?page=${page}&size=6`, { revalidate: 120, tags: ["events"] }),
  event: (slug) =>
    apiFetch(`/api/v1/public/events/${slug}`, {
      revalidate: 120,
      tags: ["events", `event-${slug}`],
    }),

  // Galleries
  galleries: ({ featured = false, limit = 60 } = {}) => {
    const qs = new URLSearchParams({ limit: String(limit) });
    if (featured) qs.set("featured", "true");
    return apiFetch(`/api/v1/public/galleries?${qs.toString()}`, {
      revalidate: 300,
      tags: ["galleries"],
    });
  },

  gallery: (slug) =>
    apiFetch(`/api/v1/public/galleries/${slug}`, {
      revalidate: 300,
      tags: ["galleries", `gallery-${slug}`],
    }),

  // Step 16: head + chair (live from staff accounts), last 3 former heads, website / more-info links
  clusterExtras: (slug) =>
    apiFetch(`/api/v1/public/cluster-extras/${slug}`, { revalidate: 300, tags: ["clusters", `cluster-${slug}`] }),

  // Step 15: chosen cover, else the first photo, per gallery slug
  galleryCovers: () =>
    apiFetch(`/api/v1/public/gallery-covers`, { revalidate: 300, tags: ["galleries"] }),

  leadership: () =>
    apiFetch(`/api/v1/public/leadership`, {
      revalidate: 300,
      tags: ["leadership"],
    }),
  leader: (username) =>
    apiFetch(`/api/v1/public/leadership/${username}`, {
      revalidate: 300,
      tags: ["leadership", `leader-${username}`],
    }),

  // ---- Business Connect (public reads) ----
  connectSectors: () =>
    apiFetch(`/api/v1/public/connect/sectors`, {
      revalidate: 300,
      tags: ["connect-sectors"],
    }),

  connectCountries: () =>
    apiFetch(`/api/v1/public/connect/countries`, {
      revalidate: 300,
      tags: ["connect-countries"],
    }),

  connectProfiles: ({
    q,
    country,
    cluster,
    sectorId,
    profileType,
    interest,
    exhibitorsOnly,
    featured,
    page = 1,
    size = 24,
  } = {}) => {
    const qs = new URLSearchParams({ page: String(page), size: String(size) });
    if (q) qs.set("q", q);
    if (country) qs.set("country", country);
    if (cluster) qs.set("cluster", cluster);
    if (sectorId) qs.set("sector_id", String(sectorId));
    if (profileType) qs.set("profile_type", profileType);
    if (interest) qs.set("interest", interest);
    if (exhibitorsOnly) qs.set("exhibitors_only", "true");
    if (featured) qs.set("featured", "true");
    return apiFetch(`/api/v1/public/connect/profiles?${qs.toString()}`, {
      revalidate: 120,
      tags: ["connect-profiles"],
    });
  },

  connectProfile: (slug) =>
    apiFetch(`/api/v1/public/connect/profiles/${slug}`, {
      revalidate: 120,
      tags: ["connect-profiles", `connect-profile-${slug}`],
    }),

  connectVenues: () =>
    apiFetch(`/api/v1/public/connect/venues`, {
      revalidate: 600,
      tags: ["connect-venues"],
    }),
};
