import { api } from "@/lib/api";
import "./AnnouncementBar.css";

export default async function AnnouncementBar() {
  let ann = null;
  try {
    ann = await api.activeAnnouncement();
  } catch {
    return null;
  }
  if (!ann || !ann.title) return null;

  const variant = ann.layout_variant || "A";

  return (
    <div className="ann-bar" data-variant={variant}>
      <div className="ann-bar__inner">
        {ann.codename === "commemoration" && (
          <div className="ann-bar__icon" aria-hidden="true">
            🕯️
          </div>
        )}
        <div className="ann-bar__main">
          <div className="ann-bar__title">
            <strong>{ann.title_en || ann.title}</strong>
            {ann.subtitle_en && (
              <span className="ann-bar__subtitle"> — {ann.subtitle_en}</span>
            )}
          </div>
          {ann.tagline_en && (
            <div className="ann-bar__tagline">{ann.tagline_en}</div>
          )}
        </div>
        {ann.countdown_target_at && (
          <CountdownPill targetIso={ann.countdown_target_at} />
        )}
        {ann.cta_label && ann.cta_url && (
          <a
            className="ann-bar__cta"
            href={ann.cta_url}
            target={ann.cta_open_in_new_tab ? "_blank" : "_self"}
            rel={ann.cta_open_in_new_tab ? "noopener noreferrer" : undefined}
          >
            {ann.cta_label}
          </a>
        )}
      </div>
    </div>
  );
}

function CountdownPill({ targetIso }) {
  const target = new Date(targetIso);
  const diff = target.getTime() - Date.now();
  if (diff <= 0) return null;
  const days = Math.ceil(diff / (1000 * 60 * 60 * 24));
  return (
    <div className="ann-bar__countdown">
      <div className="ann-bar__countdown-num">{days}</div>
      <div className="ann-bar__countdown-label">DAYS LEFT</div>
    </div>
  );
}
