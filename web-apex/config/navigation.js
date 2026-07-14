import { SITE } from "./site";

// Top nav. Order is changeable here; sub-menus render as mega menus on desktop,
// accordion on mobile. `external: true` means link opens in new tab and renders
// an arrow icon. `comingSoon: true` shows a soft "Coming soon" badge.
export const TOP_NAV = [
  { key: "home", href: "/", labelKey: "nav.home" },

  {
    key: "about",
    href: "/about",
    labelKey: "nav.about",
    columns: [
      {
        title: "About PSF",
        items: [
          { label: "Background", href: "/about/background" },
          { label: "PSF 25", href: "/about/psf-25" },
          { label: "Strategies", href: "/about/strategies" },
          { label: "Mission & Values", href: "/about/mission-values" },
          { label: "Business in Rwanda", href: "/about/business-in-rwanda" },
          { label: "Subsidiary Sites", href: "/about/subsidiary-sites" },
          { label: "FAQ", href: "/about/faq" },
        ],
      },
    ],
  },

  // Clusters: NOT a dropdown — links straight to the grid page
  { key: "clusters", href: "/clusters", labelKey: "nav.clusters" },

  {
    key: "membership",
    href: "/membership",
    labelKey: "nav.membership",
    columns: [
      {
        title: "Membership Categories",
        items: [
          { label: "Golden Circle", href: "/membership/golden-circle" },
          { label: "Indashyikirwa", href: "/membership/indashyikirwa" },
          { label: "Ordinary", href: "/membership/ordinary" },
          { label: "Junior Giants", href: "/membership/junior-giants" },
        ],
      },
    ],
  },

  { key: "services", href: "/services", labelKey: "nav.services" },

  {
    key: "events",
    href: "/events",
    labelKey: "nav.events",
    columns: [
      {
        title: "Flagship Events",
        items: [
          { label: "Exhibitions", href: "/events/exhibitions" },
          { label: "RITF Expo", href: "/events/ritf-expo" },
          { label: "GBF", href: "/events/gbf" },
          { label: "Calendar", href: "/events/calendar" },
          { label: "Trade Missions", href: "/trade-missions" },
        ],
      },
    ],
  },

  {
    key: "leadership",
    href: "/leadership",
    labelKey: "nav.leadership",
    columns: [
      {
        title: "Leadership",
        items: [
          { label: "PSF Board", href: "/leadership/psf-board" },
          { label: "PSF Management", href: "/leadership/psf-management" },
          { label: "Staff Members", href: "/leadership/staff-members" },
        ],
      },
    ],
  },
  {
    key: "publications",
    href: "/publications",
    labelKey: "nav.publications",
    columns: [
      {
        title: "Publications",
        items: [
          { label: "Articles & Press", href: "/publications" },
          { label: "Newsletters", href: "/newsletters" },
          { label: "Gallery", href: "/gallery" },
          { label: "Testimonials", href: "/testimonials" },
        ],
      },
    ],
  },

  {
    key: "booking",
    href: "/booking",
    labelKey: "nav.booking",
    columns: [
      {
        title: "Booking & Register",
        items: [
          { label: "Become a Member", href: SITE.membersUrl, external: true },
          { label: "Book Expo Stand", href: SITE.bookingUrl, external: true },
          {
            label: "Book Appointment",
            href: "/booking/appointment",
            comingSoon: true,
          },
        ],
      },
    ],
  },

  { key: "contact", href: "/contact", labelKey: "nav.contact" },
];

// Footer columns — use flex layout, NOT equal-width columns
export const FOOTER = {
  about: {
    blurb:
      "Private Sector Federation (PSF) is a professional organization dedicated to promoting and representing the interests of Rwandan business community. It is an umbrella organization that groups 5 clusters.",
  },
  quickLinks: {
    title: "Quick Links",
    items: [
      { label: "Home", href: "/" },
      { label: "About", href: "/about" },
      { label: "Clusters", href: "/clusters" },
      { label: "Services", href: "/services" },
      { label: "Events", href: "/events" },
      { label: "Publications", href: "/publications" },
      { label: "Membership", href: "/membership" },
      { label: "Contact", href: "/contact" },
    ],
  },
  psfLinks: {
    title: "PSF Links",
    items: [
      { label: "Press Releases", href: "/publications" },
      { label: "Business Portal", href: SITE.membersUrl, external: true },
      { label: "Book Expo Stand", href: SITE.bookingUrl, external: true },
      { label: "BRC Site", href: "https://brc.psf.org.rw", external: true },
      {
        label: "Financing Gateway",
        href: "https://financing.psf.org.rw",
        external: true,
      },
      {
        label: "Staff Leave MIS",
        href: "https://leave.psf.org.rw",
        external: true,
      },
    ],
  },
};
