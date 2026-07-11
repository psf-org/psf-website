import { api } from "@/lib/api";
import Link from "next/link";
import PageHero from "@/components/common/PageHero";
import Section from "@/components/common/Section";
import Container from "@/components/common/Container";
import Icon from "@/components/common/Icon";
import EventCard from "@/components/events/EventCard";
import "./Events.css";

export const metadata = {
  title: "Events",
  description:
    "PSF events — exhibitions, expos, business forums, and the full calendar of upcoming activities.",
};

const FLAGSHIP_TILES = [
  {
    href: "/events?series=ritf",
    label: "RITF Expo",
    blurb: "Rwanda International Trade Fair.",
    icon: "award",
  },
  {
    href: "/events?series=gbf",
    label: "GBF",
    blurb: "Global Business Forum — annual flagship.",
    icon: "users",
  },
  {
    href: "/events?series=kwibuka",
    label: "Kwibuka",
    blurb: "Commemoration activities.",
    icon: "calendar",
  },
  {
    href: "/trade-missions",
    label: "Trade Missions",
    blurb: "International business delegations.",
    icon: "briefcase",
  },
];

export default async function EventsIndex({ searchParams }) {
  const params = (await searchParams) || {};
  const series = params?.series || null;

  // Featured + upcoming in parallel
  const [featuredData, upcomingData] = await Promise.all([
    api.events({ status: "featured", limit: 6 }).catch(() => ({ items: [] })),
    api
      .events({ status: "upcoming", limit: 12, series: series || undefined })
      .catch(() => ({ items: [] })),
  ]);

  const featured = featuredData.items || [];
  const upcoming = upcomingData.items || [];

  return (
    <>
      <PageHero
        title="Events"
        kicker="What's coming up"
        subtitle="PSF runs flagship events year-round — exhibitions, expos, business forums, member mixers, and trade missions."
        breadcrumb={[{ label: "Events" }]}
      />

      {/* Flagship quick-links */}
      <Section padding="default">
        <Container>
          <div className="ev-flagship">
            {FLAGSHIP_TILES.map((t) => (
              <Link key={t.href} href={t.href} className="ev-flagship__tile">
                <div className="ev-flagship__icon">
                  <Icon name={t.icon} size={28} color="#10b981" />
                </div>
                <h3 className="ev-flagship__label">{t.label}</h3>
                <p className="ev-flagship__blurb">{t.blurb}</p>
              </Link>
            ))}
          </div>
        </Container>
      </Section>

      {/* Featured events (real) */}
      {featured.length > 0 && (
        <Section padding="default">
          <Container>
            <div className="ev-section-head">
              <Icon name="star" size={18} color="#f97316" />
              <h2>Featured events</h2>
            </div>
            <div className="ev-grid">
              {featured.map((ev) => (
                <EventCard
                  key={ev.event_id || ev.slug}
                  event={ev}
                  variant="wide"
                />
              ))}
            </div>
          </Container>
        </Section>
      )}

      {/* Upcoming events */}
      <Section variant="tinted" padding="default">
        <Container>
          <div className="ev-section-head">
            <h2>Upcoming events</h2>
            <span className="ev-count">
              {upcoming.length} event{upcoming.length === 1 ? "" : "s"}
              {series ? ` · ${series.toUpperCase()}` : ""}
            </span>
          </div>

          {series && (
            <Link href="/events" className="ev-clear-filter">
              <Icon name="close" size={14} /> Clear filter
            </Link>
          )}

          {upcoming.length === 0 ? (
            <div className="ev-empty">
              No upcoming events{series ? " in this series" : ""} right now.
              Check back soon or subscribe to our newsletter.
            </div>
          ) : (
            <div className="ev-grid">
              {upcoming.map((ev) => (
                <EventCard
                  key={ev.event_id || ev.slug}
                  event={ev}
                  variant="wide"
                />
              ))}
            </div>
          )}
        </Container>
      </Section>
    </>
  );
}
