import { SITE } from "./site";
import { publishedCategories } from "./membership";

// Items with `portal: "<key>"` only show when that portal is live (config/site.js → portals).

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
          { label: "Strategies", href: "/about/strategies" },
          { label: "Mission & Values", href: "/about/mission-values" },
          { label: "Business in Rwanda", href: "/about/business-in-rwanda" },
          { label: "PSF websites", href: "/about/subsidiary-sites" },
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
        // Follows config/membership.js: a category appears here once it is published there.
        items: [
          ...publishedCategories().map(([slug, m]) => ({ label: m.title, href: `/membership/${slug}` })),
          { label: "How to apply", href: "/membership#how-to-apply" },
          { label: "Apply online (Quitus, PET)", href: "/membership#apply-online" },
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
        title: "Events",
        items: [
          { label: "Exhibitions", href: "/events/exhibitions" },
          { label: "RITF Expo", href: "/events/ritf-expo" },
          { label: "Business forums", href: "/events/forums" },
          // GUIDE-029: hidden from the menu for now (the page still works by its address)
          // { label: "Calendar", href: "/events/calendar" },
          // GUIDE-029: hidden from the menu for now (the page still works by its address)
          // { label: "Trade Missions", href: "/trade-missions" },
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
          { label: "Highlights (videos)", href: "/highlights" },
          { label: "Success stories", href: "/stories" },
          // GUIDE-029: hidden from the menu for now (the page still works by its address)
          // { label: "Testimonials", href: "/testimonials" },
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
        title: "Connect",
        items: [
          { label: "Become a Member", href: SITE.portals.members.url, external: true, portal: "members" },
          { label: "Book Expo Stand", href: SITE.portals.booking.url, external: true, portal: "booking" },
          { label: "Business Portal", href: SITE.portals.business.url, external: true, portal: "business" },
          // GUIDE-029: hidden from the menu for now (the page still works by its address)
          // { label: "Business Connect", href: "/connect" },
          { label: "Membership categories", href: "/membership" },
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
      "Private Sector Federation (PSF) is a professional organization dedicated to promoting and representing the interests of Rwanda's business community. It is an umbrella organization that groups 5 clusters.",
  },
  quickLinks: {
    title: "Quick Links",
    items: [
      { label: "Home", href: "/" },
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
      { label: "Press Releases", href: "/publications", external: false },
      { label: "Financing Gateway", href: "https://rwanda.financinggateway.org/en", external: true },
      { label: "Imanzi Business Institute (IBI)", href: "https://www.ibi.org.rw/", external: true },
      { label: "Book Expo Stand", href: SITE.portals.booking.url, external: true, portal: "booking" },
      { label: "BRC Site", href: "https://brc.psf.org.rw", external: true },
      { label: "Success Stories", href: "/stories", external: false },
    ],
  },
};

const isLive = (item) => !item.portal || SITE.portals[item.portal]?.live;

/** Menus with links to portals that are not live yet removed. */
export const visibleNav = (nav = TOP_NAV) =>
  nav.map((top) => (top.columns ? { ...top, columns: top.columns.map((c) => ({ ...c, items: c.items.filter(isLive) })) } : top));
export const visibleItems = (items = []) => items.filter(isLive);
