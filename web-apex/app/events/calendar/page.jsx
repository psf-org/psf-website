import { api } from "@/lib/api";
import PageHero from "@/components/common/PageHero";
import Section from "@/components/common/Section";
import Container from "@/components/common/Container";
import Eyebrow from "@/components/common/Eyebrow";
import EventCard from "@/components/events/EventCard";

export const metadata = { title: "Events Calendar" };

function eventStart(ev) {
  return ev.starts_at || ev.start_at || null;
}

function groupByMonth(events) {
  const groups = {};
  for (const ev of events) {
    const iso = eventStart(ev);
    if (!iso) continue;
    const d = new Date(iso);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const label = d.toLocaleString("en-US", { month: "long", year: "numeric" });
    if (!groups[key]) groups[key] = { label, items: [] };
    groups[key].items.push(ev);
  }
  return Object.keys(groups)
    .sort()
    .map((k) => groups[k]);
}

export default async function CalendarPage() {
  const data = await api
    .events({ status: "upcoming", limit: 100 })
    .catch(() => ({ items: [] }));
  const grouped = groupByMonth(data.items || []);

  return (
    <>
      <PageHero
        title="Events Calendar"
        kicker="Full Schedule"
        subtitle="Every upcoming PSF event, organized chronologically."
        breadcrumb={[
          { label: "Events", href: "/events" },
          { label: "Calendar" },
        ]}
      />

      <Section padding="default">
        <Container>
          {grouped.length === 0 ? (
            <div
              style={{
                padding: "var(--s-7)",
                textAlign: "center",
                color: "var(--psf-ink-500)",
              }}
            >
              No events on the calendar right now.
            </div>
          ) : (
            grouped.map((g) => (
              <div key={g.label} style={{ marginBottom: "var(--s-7)" }}>
                <div
                  style={{
                    display: "flex",
                    alignItems: "baseline",
                    gap: "var(--s-3)",
                    marginBottom: "var(--s-4)",
                    paddingBottom: "var(--s-2)",
                    borderBottom: "2px solid var(--psf-green-100)",
                  }}
                >
                  <Eyebrow>Month</Eyebrow>
                  <h2 style={{ margin: 0 }}>{g.label}</h2>
                  <span
                    style={{
                      marginLeft: "auto",
                      fontSize: 13,
                      color: "var(--psf-ink-500)",
                    }}
                  >
                    {g.items.length} event{g.items.length === 1 ? "" : "s"}
                  </span>
                </div>

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(380px, 1fr))",
                    gap: "var(--s-4)",
                  }}
                >
                  {g.items.map((ev) => (
                    <EventCard
                      key={ev.event_id || ev.slug}
                      event={ev}
                      variant="wide"
                    />
                  ))}
                </div>
              </div>
            ))
          )}
        </Container>
      </Section>
    </>
  );
}
