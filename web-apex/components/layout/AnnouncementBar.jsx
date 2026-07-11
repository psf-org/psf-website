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
  const variant = ann.layout_variant || "A";

  return (
    <div
      className="ann-bar"
      data-variant={variant}
      data-kwibuka={isKwibuka ? "true" : "false"}
    >
      <div className="ann-bar__inner">
        {isKwibuka && (
          <span className="ann-bar__flame" aria-hidden="true">
            🕯️
          </span>
        )}

        {/* Message block: title + subtitle */}
        <div className="ann-bar__message">
          <span className="ann-bar__title">{title}</span>
          {subtitle && <span className="ann-bar__subtitle">{subtitle}</span>}
        </div>

        {/* Tagline pill */}
        {tagline && <span className="ann-bar__tagline">{tagline}</span>}

        {/* Countdown */}
        {ann.countdown_target_at && (
          <Countdown targetIso={ann.countdown_target_at} />
        )}

        {/* CTA */}
        {ann.cta_label && ann.cta_url && (
          <a
            className="ann-bar__cta"
            href={ann.cta_url}
            target={ann.cta_open_in_new_tab ? "_blank" : "_self"}
            rel={ann.cta_open_in_new_tab ? "noopener noreferrer" : undefined}
          >
            {ann.cta_label}
            <svg
              width="13"
              height="13"
              viewBox="0 0 24 24"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M5 12h14M13 6l6 6-6 6"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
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
