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

  const label = ann.title_en || ann.title;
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

        <span className="ann-bar__label">{label}</span>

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
  return <span className="ann-bar__days">{days}d</span>;
}
