import Link from "next/link";
import Image from "next/image";
import Icon from "@/components/common/Icon";
import { resolveMediaUrl } from "@/lib/media";
import { eventWhen, eventPhase, feedbackOpen } from "@/lib/event-dates";
import "./ExpoCard.css";

const isUsable = (p) => typeof p === "string" && p.length > 1 && (p.startsWith("/") || p.startsWith("http"));

/** One exhibition, always the same size (GUIDE-024): cover, name, short description, venue, dates from–to, e-mail, phone.
 *  `event` may be missing (no edition published yet): the series' usual months and venue are shown instead. */
export default function ExpoCard({ series, event, region }) {
  const ev = event || {};
  const title = ev.title_en || series?.name || "Exhibition";
  const text = ev.subtitle_en || series?.description_en || "Buyers, sellers and partners under one roof.";
  const venue = ev.venue || ev.location_name || series?.usual_venue || "Venue to be announced";
  const when = event ? eventWhen(ev) : series?.usual_months ? `Usually ${series.usual_months}` : "Dates announced soon";
  const cover = resolveMediaUrl(ev.cover_image_path);
  const href = event ? `/events/${ev.slug}` : series ? (series.series_key === "ritf-expo" ? "/events/ritf-expo" : `/events/series/${series.series_key}`) : "/events/exhibitions";
  const mail = ev.contact_email || null;   // GUIDE-029: shown only when the event has one (can be added later)
  return (
    <article className="expo">
      <Link href={href} className="expo__media" aria-label={title}>
        {isUsable(cover) ? (
          <>
            <Image src={cover} alt="" aria-hidden="true" fill sizes="20vw" className="expo__blur" />
            <Image src={cover} alt="" fill sizes="(max-width: 700px) 100vw, (max-width: 1100px) 50vw, 33vw" style={{ objectFit: "contain" }} />
          </>
        ) : (
          <span className="expo__fallback"><Icon name="calendar" size={26} color="#10b981" /></span>
        )}
        {region && <span className="expo__region">{region}</span>}
        {ev.placeholder ? <span className="expo__tbc">Details being confirmed</span>
          : ev.date_tbc && eventPhase(ev) !== "past" ? <span className="expo__tbc">Exact dates to be confirmed</span> : null}
        {event && eventPhase(ev) === "ongoing" && <span className="expo__live">On now</span>}
      </Link>
      <div className="expo__body">
        <h3 className="expo__title"><Link href={href}>{title}</Link></h3>
        <p className="expo__text">{text}</p>
        <ul className="expo__facts">
          <li><Icon name="calendar" size={14} /><span>{when}</span></li>
          <li><Icon name="mapPin" size={14} /><span>{venue}</span></li>
          {mail && <li><Icon name="mail" size={14} /><a href={`mailto:${mail}`}>{mail}</a></li>}
          {ev.contact_phone && <li><Icon name="phone" size={14} /><a href={`tel:${ev.contact_phone.replace(/\s+/g, "")}`}>{ev.contact_phone}</a></li>}
        </ul>
        <div className="expo__ctas">
          <Link href={href} className="expo__cta">Details <Icon name="arrowRight" size={13} /></Link>
          {event && feedbackOpen(ev) && (
            <Link href={`/events/${ev.slug}#feedback`} className="expo__fb">
              <Icon name="chat" size={13} /> {eventPhase(ev) === "past" ? "Share your experience" : "Give feedback"}
            </Link>
          )}
        </div>
      </div>
    </article>
  );
}
