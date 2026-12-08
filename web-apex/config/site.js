export const SITE = {
  name: "Private Sector Federation",
  shortName: "PSF",
  tagline: "Rwanda's apex private-sector body",
  description:
    "The Private Sector Federation (PSF) is a professional organization dedicated to promoting and representing the interests of the Rwandan business community. It groups 5 clusters.",
  url: process.env.NEXT_PUBLIC_SITE_URL || "https://psf.org.rw",
  membersUrl: process.env.NEXT_PUBLIC_MEMBERS_URL || "https://members.psf.org.rw",
  bookingUrl: process.env.NEXT_PUBLIC_BOOKING_URL || "https://booking.psf.org.rw",
  // Other PSF portals. A portal appears in menus and pages only when live is true
  // (set NEXT_PUBLIC_<NAME>_LIVE=true in web-apex/.env.local and rebuild). Add a new portal here.
  portals: {
    members: { label: "Members Portal", url: process.env.NEXT_PUBLIC_MEMBERS_URL || "https://members.psf.org.rw", live: process.env.NEXT_PUBLIC_MEMBERS_LIVE === "true" },
    booking: { label: "Expo Stand Booking", url: process.env.NEXT_PUBLIC_BOOKING_URL || "https://booking.psf.org.rw", live: process.env.NEXT_PUBLIC_BOOKING_LIVE === "true" },
    business: { label: "Business Portal", url: process.env.NEXT_PUBLIC_BUSINESS_URL || "https://business.psf.org.rw", live: process.env.NEXT_PUBLIC_BUSINESS_LIVE === "true" },
    financing: { label: "Financing Gateway", url: "https://rwanda.financinggateway.org/en", live: true },
    brc: { label: "Business Research Centre (BRC)", url: "https://brc.psf.org.rw", live: true },
    ibi: { label: "Imanzi Business Institute (IBI)", url: "https://www.ibi.org.rw/", live: true },
    specialized: { label: "Specialized Cluster (PSF-SC)", url: "https://psf-sc.com/", live: true },
  },
  contact: {
    address: "KK 34 Ave, Kigali",
    poBox: "PO Box: 319 Kigali, Rwanda",
    email: "secretariat@psf.org.rw",
    phone: "+250 (788) 123-300",
    tollFree: "2233",
    ussd: "*779#",
  },
  social: {
    twitter: "https://twitter.com/PSF_Rwanda",
    facebook: "https://facebook.com/PSFRwanda",
    linkedin: "https://linkedin.com/company/private-sector-federation-rwanda",
    youtube: "https://youtube.com/@PSFRwanda",
    instagram: "https://instagram.com/psf_rwanda",
  },
  features: {
    // "Ask PSF" floating assistant. Off until NEXT_PUBLIC_AI_CHAT_ENABLED=true (web-apex/.env.local, then rebuild).
    aiChat: process.env.NEXT_PUBLIC_AI_CHAT_ENABLED === "true",
    // USSD *779# is promoted only while an Expo runs: NEXT_PUBLIC_USSD_ENABLED=true in web-apex/.env.local, rebuild; false after.
    ussd: process.env.NEXT_PUBLIC_USSD_ENABLED === "true",
    newsletterSubscribe: true,
    feedbackButton: true,
  },
};

/** "Apply for membership": the Members Portal once live, until then the how-to-apply steps on this site. */
SITE.apply = SITE.portals.members.live
  ? { href: SITE.portals.members.url, external: true }
  : { href: "/membership#how-to-apply", external: false };

/** Portal link if the portal is live, otherwise null. */
export const portal = (key) => (SITE.portals[key]?.live ? SITE.portals[key] : null);
