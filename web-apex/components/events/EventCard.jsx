import Link from "next/link";
import Image from "next/image";
import Icon from "@/components/common/Icon";
import { resolveMediaUrl } from "@/lib/media";
import { eventBadge, eventPhase, eventWhen } from "@/lib/event-dates";
import "./EventCard.css";
import L from "@/components/common/L";

const isUsable = (p) => typeof p === "string" && p.length > 1 && (p.startsWith("/") || p.startsWith("http"));
const PHASE = { ongoing: "Happening now", past: "Completed" };

/** variant: "wide" (grid card) | "row" (horizontal, two per row on desktop) | "featured" (large). */
export default function EventCard({ event, variant = "wide", showPhase = true }) {
  const title = event.title_en || event.title || "Event";
  const subtitle = event.subtitle_en || event.subtitle || null;
  const venue = event.location_name || event.venue || null;
  const cover = resolveMediaUrl(event.cover_image_path);
  const badge = eventBadge(event);
  const phase = eventPhase(event);
  return (
    <Link href={`/events/${event.slug}`} className={`evcard evcard--${variant} evcard--${phase}`}>
      <div className="evcard__media">
        {isUsable(cover) ? (
          <Image src={cover} alt="" fill sizes="(max-width: 768px) 100vw, 40vw" style={{ objectFit: "cover" }} />
        ) : (
          <div className="evcard__media-fallback"><Icon name="calendar" size={28} color="#10b981" /></div>
        )}
        <div className={`evcard__date-badge${event.date_tbc ? " is-tbc" : ""}`}>
          <span className="evcard__date-day">{badge.top}</span>
          <span className="evcard__date-month">{badge.bottom}</span>
        </div>
        {showPhase && PHASE[phase] && <span className={`evcard__phase evcard__phase--${phase}`}>{PHASE[phase]}</span>}
      </div>
      <div className="evcard__body">
        {event.series_name && <span className="evcard__series">{event.series_name}</span>}
        <h3 className="evcard__title"><L en={title} fr={event.title_fr} /></h3>
        {subtitle && <p className="evcard__lead"><L en={subtitle} fr={event.subtitle_fr} /></p>}
        <ul className="evcard__facts">
          <li><Icon name="calendar" size={14} /><span>{eventWhen(event)}</span></li>
          {venue && <li><Icon name="mapPin" size={14} /><span>{venue}</span></li>}
          {event.organisers && <li><Icon name="users" size={14} /><span>{event.organisers}</span></li>}
        </ul>
        <span className="evcard__cta">View details <Icon name="arrowRight" size={14} /></span>
      </div>
    </Link>
  );
}
