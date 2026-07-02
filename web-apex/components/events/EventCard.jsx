import Link from "next/link";
import Image from "next/image";
import Icon from "@/components/common/Icon";
import "./EventCard.css";

function formatDate(iso) {
  if (!iso) return { day: "--", month: "---" };
  const d = new Date(iso);
  return {
    day: String(d.getDate()).padStart(2, "0"),
    month: d.toLocaleString("en-US", { month: "short" }).toUpperCase(),
    year: d.getFullYear(),
  };
}

/** Variants: "compact" (homepage) | "wide" (listing pages) | "featured" (hero of a sub-page) */
export default function EventCard({ event, variant = "wide" }) {
  const date = formatDate(event.start_at);
  const href = `/events/${event.slug}`;

  if (variant === "featured") {
    return (
      <Link href={href} className="evcard evcard--featured">
        <div className="evcard__media">
          {event.cover_image_path ? (
            <Image
              src={event.cover_image_path}
              alt=""
              fill
              sizes="(max-width: 1024px) 100vw, 60vw"
              style={{ objectFit: "cover" }}
            />
          ) : (
            <div className="evcard__media-fallback" />
          )}
        </div>
        <div className="evcard__body">
          <div className="evcard__date evcard__date--inline">
            <Icon name="calendar" size={16} />
            <span>
              {date.day} {date.month} {date.year}
            </span>
          </div>
          <h2 className="evcard__title">{event.title_en || event.title}</h2>
          {event.subtitle && <p className="evcard__lead">{event.subtitle}</p>}
          <div className="evcard__venue">
            <Icon name="mapPin" size={14} />
            <span>{event.venue || "Venue TBA"}</span>
          </div>
          <span className="evcard__cta">
            View details <Icon name="arrowRight" size={14} />
          </span>
        </div>
      </Link>
    );
  }

  return (
    <Link href={href} className={`evcard evcard--${variant}`}>
      <div className="evcard__date">
        <div className="evcard__day">{date.day}</div>
        <div className="evcard__month">{date.month}</div>
        {variant === "wide" && <div className="evcard__year">{date.year}</div>}
      </div>
      <div className="evcard__body">
        <h3 className="evcard__title">{event.title_en || event.title}</h3>
        <div className="evcard__venue">
          <Icon name="mapPin" size={14} />
          <span>{event.venue || "Venue TBA"}</span>
        </div>
        {event.subtitle && <p className="evcard__lead">{event.subtitle}</p>}
        <span className="evcard__cta">
          View details <Icon name="arrowRight" size={14} />
        </span>
      </div>
    </Link>
  );
}
