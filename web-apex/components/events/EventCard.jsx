import Link from "next/link";
import Image from "next/image";
import Icon from "@/components/common/Icon";
import { resolveMediaUrl } from "@/lib/media";
import "./EventCard.css";

function eventStart(ev) {
  return ev.starts_at || ev.start_at || null;
}

function formatDate(iso) {
  if (!iso) return { day: "--", month: "TBA", year: "" };
  const d = new Date(iso);
  return {
    day: String(d.getDate()).padStart(2, "0"),
    month: d.toLocaleString("en-US", { month: "short" }).toUpperCase(),
    year: d.getFullYear(),
  };
}

function isUsable(p) {
  return (
    typeof p === "string" &&
    p.length > 1 &&
    (p.startsWith("/") || p.startsWith("http"))
  );
}

export default function EventCard({ event, variant = "wide" }) {
  const title = event.title_en || event.title || "Event";
  const subtitle = event.subtitle_en || event.subtitle || null;
  const venue = event.location_name || event.venue || null;
  const cover = resolveMediaUrl(event.cover_image_path);
  const startsAt = eventStart(event);
  const date = formatDate(startsAt);
  const href = `/events/${event.slug}`;

  return (
    <Link href={href} className={`evcard evcard--${variant}`}>
      <div className="evcard__media">
        {isUsable(cover) ? (
          <Image
            src={cover}
            alt={title}
            fill
            sizes="(max-width: 768px) 100vw, 33vw"
            style={{ objectFit: "cover" }}
          />
        ) : (
          <div className="evcard__media-fallback">
            <Icon name="calendar" size={28} color="#10b981" />
          </div>
        )}
        <div className="evcard__date-badge">
          <span className="evcard__date-day">{date.day}</span>
          <span className="evcard__date-month">{date.month}</span>
        </div>
      </div>
      <div className="evcard__body">
        <h3 className="evcard__title">{title}</h3>
        {venue && (
          <div className="evcard__venue">
            <Icon name="mapPin" size={14} />
            <span>{venue}</span>
          </div>
        )}
        {subtitle && <p className="evcard__lead">{subtitle}</p>}
        <span className="evcard__cta">
          View details <Icon name="arrowRight" size={14} />
        </span>
      </div>
    </Link>
  );
}
