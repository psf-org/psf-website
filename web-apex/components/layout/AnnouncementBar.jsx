import { api } from "@/lib/api";
import "./AnnouncementBar.css";

export default async function AnnouncementBar() {
  let ann = null;
  try {
    ann = await api.activeAnnouncement();
  } catch {
    return null;
  }
  if (!ann || !(ann.title_en || ann.title)) return null;

  const title = ann.title_en || ann.title;
  const subtitle = ann.subtitle_en || ann.subtitle || null;
  const tagline = ann.tagline_en || ann.tagline || null;
  const isKwibuka = ann.codename === "commemoration";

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
          {subtitle && <span className="ann-bar__subtitle">{subtitle}</span>}
        </div>

        {tagline && <span className="ann-bar__tagline">{tagline}</span>}

        {ann.countdown_target_at && (
          <Countdown targetIso={ann.countdown_target_at} />
        )}

        {/* Primary CTA — clickable, opens in new tab per admin flag */}
        {ann.cta_label && ann.cta_url && (
          <a
            className="ann-bar__cta"
            href={ann.cta_url}
            target={linkTarget}
            rel={linkRel}
            style={ctaStyle}
          >
            {ann.cta_label}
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
