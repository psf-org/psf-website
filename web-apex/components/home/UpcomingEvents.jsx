"use client";

import { useRef } from "react";
import Link from "next/link";
import Section from "@/components/common/Section";
import Eyebrow from "@/components/common/Eyebrow";
import Button from "@/components/common/Button";
import Icon from "@/components/common/Icon";
import "./UpcomingEvents.css";

function formatEventDate(iso) {
  if (!iso) return { day: "--", month: "---" };
  const d = new Date(iso);
  return {
    day: String(d.getDate()).padStart(2, "0"),
    month: d.toLocaleString("en-US", { month: "short" }).toUpperCase(),
  };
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
            <Icon name="chevronLeft" size={20} />
          </button>
          <button
            type="button"
            onClick={() => scrollBy(1)}
            aria-label="Next events"
          >
            <Icon name="chevronRight" size={20} />
          </button>
        </div>
      </div>

      <div className="upc-events__track" ref={trackRef}>
        {events.map((ev) => {
          const date = formatEventDate(ev.start_at);
          return (
            <Link
              key={ev.event_id || ev.slug}
              href={`/events/${ev.slug}`}
              className="event-card"
            >
              <div className="event-card__date">
                <div className="event-card__day">{date.day}</div>
                <div className="event-card__month">{date.month}</div>
              </div>
              <div className="event-card__body">
                <h3 className="event-card__title">{ev.title_en || ev.title}</h3>
                <div className="event-card__venue">
                  <Icon name="mapPin" size={14} />
                  <span>{ev.venue || "Venue TBA"}</span>
                </div>
                <Button variant="outline" size="sm">
                  Register
                </Button>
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
          iconRight={<Icon name="arrowRight" size={16} />}
        >
          View full calendar
        </Button>
      </div>
    </Section>
  );
}
