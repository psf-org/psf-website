"use client";
import { useRef } from "react";
import Link from "next/link";
import Section from "@/components/common/Section";
import Eyebrow from "@/components/common/Eyebrow";
import Button from "@/components/common/Button";
import Icon from "@/components/common/Icon";
import { resolveMediaUrl } from "@/lib/media";
import "./UpcomingEvents.css";
// Kigali time, so a 09:00 event never shows the previous day on a server in UTC.
function formatEventDate(iso, tbc) {
if (!iso) return { day: "--", month: "---" };
const d = new Date(iso);
const month = d.toLocaleString("en-US", { month: "short", timeZone: "Africa/Kigali" }).toUpperCase();
if (tbc) return { day: "TBC", month };
return { day: d.toLocaleString("en-US", { day: "2-digit", timeZone: "Africa/Kigali" }), month };
}
export default function UpcomingEvents({ events = [] }) {
const trackRef = useRef(null);
if (!Array.isArray(events) || events.length === 0) return null;
function scrollBy(dir) {
const track = trackRef.current;
if (!track) return;
const cardWidth = track.querySelector(".event-card")?.offsetWidth || 320;
const step = (cardWidth + 24) * dir;
track.scrollBy({ left: step, behavior: "smooth" });
}
return (
<Section variant="tinted" padding="default" id="events">
<div className="upc-events__head">
<div>
<Eyebrow>Save the date</Eyebrow>
<h2>Upcoming events</h2>
</div>
<div className="upc-events__nav">
<button
type="button"
onClick={() => scrollBy(-1)}
aria-label="Previous events"
>
<Icon name="chevronLeft" size={10} />
</button>
<button
type="button"
onClick={() => scrollBy(1)}
aria-label="Next events"
>
<Icon name="chevronRight" size={10} />
</button>
</div>
</div>
<div className="upc-events__track" ref={trackRef}>
{events.map((ev) => {
const date = formatEventDate(ev.start_at, ev.date_tbc);
const cover = resolveMediaUrl(ev.cover_image_path);
// Only events with a registration link ask people to register; the others (poster-style
// announcements, dates still to be confirmed) just open the details page.
const action = ev.registration_url ? "Register" : ev.date_tbc ? "Save the date" : "Details";
return (
<Link
key={ev.event_id || ev.slug}
href={`/events/${ev.slug}`}
className={`event-card${cover ? " event-card--poster" : ""}`}
>
{cover && (
<div className="event-card__cover">
<img src={cover} alt="" loading="lazy" />
</div>
)}
<div className="event-card__row">
<div className={`event-card__date${ev.date_tbc ? " is-tbc" : ""}`}>
<div className="event-card__day">{date.day}</div>
<div className="event-card__month">{date.month}</div>
</div>
<div className="event-card__body">
<h3 className="event-card__title">{ev.title_en || ev.title}</h3>
<div className="event-card__venue">
<Icon name="mapPin" size={14} />
<span>{ev.venue || "Venue to be announced"}</span>
</div>
<span className={`event-card__action${ev.registration_url ? " is-primary" : ""}`}>
{action}
<Icon name="arrowRight" size={14} />
</span>
</div>
</div>
</Link>
);
})}
</div>
<div className="upc-events__view-all">
<Button
href="/events"
variant="ghost"
size="md"
iconRight={<Icon name="arrowRight" size={10} />}
>
View full calendar
</Button>
</div>
</Section>
);
}
