export const SITE = {
  name: "Private Sector Federation",
  shortName: "PSF",
  tagline: "Rwanda's apex private-sector body",
  description:
    "PSF is a professional organization dedicated to promoting and representing the interests of Rwandan business community, grouping 5 sectoral clusters.",
  url: process.env.NEXT_PUBLIC_SITE_URL || "https://psf.org.rw",
  apiBase: process.env.NEXT_PUBLIC_API_BASE || "",
  membersUrl:
    process.env.NEXT_PUBLIC_MEMBERS_URL || "https://members.psf.org.rw",
  bookingUrl:
    process.env.NEXT_PUBLIC_BOOKING_URL || "https://booking.psf.org.rw",

  contact: {
    address: "KK 34 Ave, Kigali, Rwanda",
    poBox: "PO Box 319 Kigali, Rwanda",
    email: "secretariat@psf.org.rw",
    phone: "+250 788 123 300",
    tollFree: "2233",
  },

  social: {
    twitter: "https://twitter.com/PSF_Rwanda",
    facebook: "https://facebook.com/PSFRwanda",
    linkedin: "https://linkedin.com/company/private-sector-federation-rwanda",
    youtube: "https://youtube.com/@PSFRwanda",
    instagram: "https://instagram.com/psf_rwanda",
  },

  features: {
    aiChat: process.env.NEXT_PUBLIC_AI_CHAT_ENABLED === "true",
    newsletterSubscribe: true,
    feedbackButton: true,
  },

  contact: {
    address: "KK 34 Ave, Kigali",
    poBox: "PO Box: 319 Kigali, Rwanda",
    email: "secretariat@psf.org.rw",
    phone: "+250 (788) 123-300",
    tollFree: "2233",
    ssd: "*779#", // ← Assigned USSD short code
  },
};
