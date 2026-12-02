// Step 15 (GUIDE-025): small calendar card (date block, small cover, title, when, where). Used on /events/calendar.
import Link from "next/link";
import Image from "next/image";
import Icon from "@/components/common/Icon";
import { resolveMediaUrl } from "@/lib/media";
import { eventBadge, eventPhase, eventWhen } from "@/lib/event-dates";
import "./CalendarCard.css";

const usable = (p) => typeof p === "string" && p.length > 1 && (p.startsWith("/") || p.startsWith("http"));

export default function CalendarCard({ event }) {
  const cover = resolveMediaUrl(event.cover_image_path);
  const badge = eventBadge(event);
  const venue = event.location_name || event.venue || null;
  const phase = eventPhase(event);
  return (
    <Link href={`/events/${event.slug}`} className={`calc calc--${phase}`}>
      <div className="calc__date">
        <span className="calc__d">{badge.top}</span>
        <span className="calc__m">{badge.bottom}</span>
      </div>
      <div className="calc__body">
        {event.series_name && <span className="calc__series">{event.series_name}</span>}
        <h3 className="calc__title">{event.title_en || event.title || "Event"}</h3>
        <span className="calc__fact"><Icon name="calendar" size={12} />{eventWhen(event)}</span>
        {venue && <span className="calc__fact"><Icon name="mapPin" size={12} />{venue}</span>}
      </div>
      {usable(cover) && (
        <div className="calc__img"><Image src={cover} alt="" fill sizes="96px" style={{ objectFit: "cover" }} /></div>
      )}
    </Link>
  );
}
