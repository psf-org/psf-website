import { api } from "@/lib/api";
import Section from "@/components/common/Section";
import Container from "@/components/common/Container";
import Eyebrow from "@/components/common/Eyebrow";
import EventCard from "./EventCard";

/**
 * Shared category-page renderer for /events/exhibitions, /events/ritf-expo, /events/gbf.
 * Fetches upcoming + past events and shows them as featured + grid.
 */
export default async function EventCategoryView({ filters, intro }) {
  const safe = (p) => p.catch(() => ({ items: [] }));
  const [up, past] = await Promise.all([
    safe(api.events({ status: "upcoming", limit: 20, ...filters })),
    safe(api.events({ status: "past", limit: 12, ...filters })),
  ]);
  const upcoming = up.items || [];
  const archive = past.items || [];

  const featured = upcoming[0];
  const others = upcoming.slice(1);

  return (
    <>
      {/* Featured upcoming */}
      {featured && (
        <Section padding="default">
          <Container>
            <Eyebrow>Next edition</Eyebrow>
            <h2 style={{ marginBottom: "var(--s-5)" }}>Coming up</h2>
            <EventCard event={featured} variant="featured" />
          </Container>
        </Section>
      )}

      {/* Description / intro */}
      {intro && (
        <Section padding="default" variant={featured ? "tinted" : "default"}>
          <Container>
            <div style={{ maxWidth: 760, margin: "0 auto" }}>{intro}</div>
          </Container>
        </Section>
      )}

      {/* Other upcoming */}
      {others.length > 0 && (
        <Section padding="default">
          <Container>
            <h2 style={{ marginBottom: "var(--s-5)" }}>More upcoming</h2>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(360px, 1fr))",
                gap: "var(--s-4)",
              }}
            >
              {others.map((ev) => (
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

      {/* Archive */}
      {archive.length > 0 && (
        <Section variant="tinted" padding="default">
          <Container>
            <Eyebrow>Past editions</Eyebrow>
            <h2 style={{ marginBottom: "var(--s-5)" }}>Archive</h2>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))",
                gap: "var(--s-4)",
              }}
            >
              {archive.map((ev) => (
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

      {/* Empty state */}
      {!featured && others.length === 0 && archive.length === 0 && (
        <Section padding="loose">
          <Container>
            <div style={{ textAlign: "center", color: "var(--psf-ink-500)" }}>
              No events to show right now. Check back soon.
            </div>
          </Container>
        </Section>
      )}
    </>
  );
}
