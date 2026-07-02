import { api } from "@/lib/api";
import Link from "next/link";
import PageHero from "@/components/common/PageHero";
import Section from "@/components/common/Section";
import Container from "@/components/common/Container";
import Icon from "@/components/common/Icon";
import EventCard from "@/components/events/EventCard";

export const metadata = {
  title: "Events",
  description:
    "PSF events — exhibitions, expos, business forums, and the full calendar of upcoming activities.",
};

const FLAGSHIP_TILES = [
  {
    href: "/events/exhibitions",
    label: "Exhibitions",
    blurb: "Trade exhibitions across sectors.",
    icon: "calendar",
  },
  {
    href: "/events/ritf-expo",
    label: "RITF Expo",
    blurb: "Rwanda International Trade Fair.",
    icon: "award",
  },
  {
    href: "/events/gbf",
    label: "GBF",
    blurb: "Global Business Forum — annual flagship.",
    icon: "users",
  },
  {
    href: "/events/calendar",
    label: "Calendar",
    blurb: "Full chronological calendar.",
    icon: "calendar",
  },
];

export default async function EventsIndex() {
  const data = await api
    .events({ status: "upcoming", limit: 12 })
    .catch(() => ({ items: [] }));
  const upcoming = data.items || [];

  return (
    <>
      <PageHero
        title="Events"
        kicker="What's coming up"
        subtitle="PSF runs flagship events year-round — exhibitions, expos, business forums, member mixers, and trade missions."
        breadcrumb={[{ label: "Events" }]}
      />

      {/* Flagship navigation */}
      <Section padding="default">
        <Container>
          <div
            style={{
              display: "grid",
              gap: "var(--s-4)",
              gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
              marginBottom: "var(--s-7)",
            }}
          >
            {FLAGSHIP_TILES.map((t) => (
              <Link
                key={t.href}
                href={t.href}
                style={{
                  background: "white",
                  border: "1px solid var(--psf-ink-100)",
                  borderRadius: "var(--radius-lg)",
                  padding: "var(--s-5)",
                  textAlign: "center",
                  color: "inherit",
                  transition: "transform 0.18s, border-color 0.18s",
                }}
              >
                <Icon name={t.icon} size={32} color="#10b981" />
                <h3 style={{ marginTop: 10, color: "var(--psf-ink-900)" }}>
                  {t.label}
                </h3>
                <p
                  style={{
                    fontSize: 13,
                    color: "var(--psf-ink-600)",
                    margin: "6px 0 0",
                  }}
                >
                  {t.blurb}
                </p>
              </Link>
            ))}
          </div>
        </Container>
      </Section>

      {/* Upcoming events list */}
      <Section variant="tinted" padding="default">
        <Container>
          <div style={{ marginBottom: "var(--s-5)" }}>
            <h2>Upcoming events</h2>
            <p style={{ color: "var(--psf-ink-600)", marginTop: 8 }}>
              {upcoming.length} event{upcoming.length === 1 ? "" : "s"} on the
              calendar.
            </p>
          </div>

          {upcoming.length === 0 ? (
            <div
              style={{
                padding: "var(--s-7)",
                background: "white",
                borderRadius: "var(--radius-lg)",
                textAlign: "center",
                color: "var(--psf-ink-500)",
              }}
            >
              No upcoming events listed at the moment. Check back soon or
              subscribe to our newsletter.
            </div>
          ) : (
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(380px, 1fr))",
                gap: "var(--s-4)",
              }}
            >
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
