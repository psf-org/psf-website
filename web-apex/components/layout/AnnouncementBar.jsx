import { api } from "@/lib/api";
import "./AnnouncementBar.css";
// When no announcement is switched on in the dashboard, the bar still has something useful to show:
// the next published event (with its countdown), otherwise the latest article. Nothing is invented:
// if the site has neither, the bar stays hidden.
async function fallbackAnnouncement() {
try {
const ev = await api.events({ status: "upcoming", limit: 1 });
const e = ev?.items?.[0];
if (e) {
const when = e.start_at ? new Date(e.start_at) : null;
const fmt = when
? when.toLocaleDateString("en-GB", e.date_tbc ? { month: "long", year: "numeric", timeZone: "Africa/Kigali" }
: { day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Kigali" })
: null;
const soon = when && when.getTime() - Date.now() < 60 * 86400000;
return {
title_en: e.title_en || e.title,
subtitle_en: [fmt && (e.date_tbc ? `${fmt} (date to be confirmed)` : fmt), e.venue].filter(Boolean).join(" · "),
tagline_en: "Upcoming event",
countdown_target_at: soon && !e.date_tbc ? e.start_at : null,
cta_label: e.registration_url ? "Register" : "Details",
cta_url: `/events/${e.slug}`,
fallback: true,
};
}
} catch {}
try {
const posts = await api.posts({ limit: 1 });
const a = posts?.items?.[0];
if (a) {
return {
title_en: a.title_en || a.title,
tagline_en: "Latest from PSF",
cta_label: "Read",
cta_url: `/publications/${a.slug}`,
fallback: true,
};
}
} catch {}
return null;
}
const hasTitle = (a) => a && (a.title_en || a.title);

// Up to two bars (GUIDE-022): when two are published at the same time (only a super admin can do that), both show,
// each one shorter, so together they take about the height of one normal bar plus a little.
export default async function AnnouncementBar() {
let list = [];
try {
list = ((await api.activeAnnouncements()) || []).filter(hasTitle).slice(0, 2);
} catch {
try { const one = await api.activeAnnouncement(); if (hasTitle(one)) list = [one]; } catch { list = []; }
}
if (!list.length) {
const fb = await fallbackAnnouncement();
if (hasTitle(fb)) list = [fb];
}
if (!list.length) return null;
const compact = list.length > 1;
return (
<div className="ann-stack" data-count={list.length}>
{list.map((ann, i) => <Bar key={ann.announcement_id || `fb-${i}`} ann={ann} compact={compact} second={i > 0} />)}
</div>
);
}

function Bar({ ann, compact, second }) {
const title = ann.title_en || ann.title;
const subtitle = ann.subtitle_en || ann.subtitle || null;
const tagline = ann.tagline_en || ann.tagline || null;
const isKwibuka = ann.codename === "commemoration" || ann.announcement_type === "commemoration";
const ctaLabel = ann.cta_label || ann.cta_label_en || null;
// Admin-set colors (fall back to PSF brand). Support a few likely key names.
const bg = ann.background_color || ann.bg_color || null;
const fg = ann.text_color || ann.foreground_color || null;
const ctaBg = ann.accent_color || ann.cta_color || null;
// Build inline style only when admin provided a color; otherwise CSS handles it.
const barStyle = {};
if (bg && !isKwibuka) barStyle.background = bg;
if (fg) barStyle.color = fg;
const ctaStyle = {};
if (ctaBg) {
ctaStyle.background = ctaBg;
ctaStyle.boxShadow = "none";
}
const newTab = ann.cta_open_in_new_tab;
const linkTarget = newTab ? "_blank" : "_self";
const linkRel = newTab ? "noopener noreferrer" : undefined;
return (
<div
className="ann-bar"
data-kwibuka={isKwibuka ? "true" : "false"}
data-fallback={ann.fallback ? "true" : "false"}
data-compact={compact ? "true" : "false"}
data-second={second ? "true" : "false"}
style={barStyle}
>
<div className="ann-bar__inner">
{isKwibuka && (
<span className="ann-bar__flame" aria-hidden="true">
🕯️
</span>
)}
<div className="ann-bar__message">
<span className="ann-bar__title">{title}</span>
{subtitle && !compact && <span className="ann-bar__subtitle">{subtitle}</span>}
</div>
{tagline && <span className="ann-bar__tagline">{tagline}</span>}
{ann.countdown_target_at && (
<Countdown targetIso={ann.countdown_target_at} />
)}
{/* Primary CTA — clickable, opens in new tab per admin flag */}
{ctaLabel && ann.cta_url && (
<a
className="ann-bar__cta"
href={ann.cta_url}
target={linkTarget}
rel={linkRel}
style={ctaStyle}
>
{ctaLabel}
<svg
width="13"
height="13"
viewBox="0 0 24 24"
fill="none"
aria-hidden="true"
>
{newTab ? (
<>
<path
d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"
stroke="currentColor"
strokeWidth="2.5"
strokeLinecap="round"
strokeLinejoin="round"
/>
<path
d="M15 3h6v6M10 14L21 3"
stroke="currentColor"
strokeWidth="2.5"
strokeLinecap="round"
strokeLinejoin="round"
/>
</>
) : (
<path
d="M5 12h14M13 6l6 6-6 6"
stroke="currentColor"
strokeWidth="2.5"
strokeLinecap="round"
strokeLinejoin="round"
/>
)}
</svg>
</a>
)}
{/* Optional secondary link */}
{ann.secondary_label && ann.secondary_url && (
<a
className="ann-bar__link"
href={ann.secondary_url}
target={ann.secondary_open_in_new_tab ? "_blank" : "_self"}
rel={
ann.secondary_open_in_new_tab ? "noopener noreferrer" : undefined
}
>
{ann.secondary_label}
</a>
)}
</div>
</div>
);
}
function Countdown({ targetIso }) {
const target = new Date(targetIso);
const diff = target.getTime() - Date.now();
if (diff <= 0) return null;
const days = Math.floor(diff / (1000 * 60 * 60 * 24));
const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
return (
<span
className="ann-bar__countdown"
aria-label={`${days} days ${hours} hours remaining`}
>
<span className="ann-bar__count-unit">
<span className="ann-bar__count-num">{days}</span>
<span className="ann-bar__count-lbl">d</span>
</span>
<span className="ann-bar__count-unit">
<span className="ann-bar__count-num">{hours}</span>
<span className="ann-bar__count-lbl">h</span>
</span>
</span>
);
}
