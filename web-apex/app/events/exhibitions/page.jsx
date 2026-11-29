import Link from "next/link";
import { api } from "@/lib/api";
import PageHero from "@/components/common/PageHero";
import Section from "@/components/common/Section";
import Container from "@/components/common/Container";
import Eyebrow from "@/components/common/Eyebrow";
import EventCard from "@/components/events/EventCard";
import Pager from "@/components/events/Pager";
import "@/components/events/EventCard.css";

export const metadata = {
  title: "Exhibitions",
  description: "PSF exhibitions: the Rwanda International Trade Fair, provincial expos and regional shows, happening now, coming up and completed.",
};
export const revalidate = 120;
const PER_PAGE = 6;

export default async function ExhibitionsPage({ searchParams }) {
  const sp = (await searchParams) || {};
  const page = Math.max(1, parseInt(sp.page, 10) || 1);
  const none = { items: [], total: 0, pages: 0 };
  const safe = (p) => p.catch(() => none);
  const [now, next, done, series] = await Promise.all([
    safe(api.events({ kind: "exhibition", status: "ongoing", limit: 6 })),
    safe(api.events({ kind: "exhibition", status: "future", limit: PER_PAGE })),
    safe(api.events({ kind: "exhibition", status: "past", limit: PER_PAGE, page })),
    safe(api.eventSeries("exhibition")),
  ]);
  const nothing = !now.items.length && !next.items.length && !done.items.length;
  return (
    <>
      <PageHero
        title="Exhibitions"
        kicker="Trade showcases"
        subtitle="The Rwanda International Trade Fair, the provincial expos and regional shows: buyers, sellers and partners under one roof."
        breadcrumb={[{ label: "Events", href: "/events" }, { label: "Exhibitions" }]}
      />

      {page === 1 && now.items.length > 0 && (
        <Section padding="default">
          <Container>
            <Eyebrow>Happening now</Eyebrow>
            <div className="evgrid evgrid--two" style={{ marginTop: "var(--s-4)" }}>
              {now.items.map((ev) => <EventCard key={ev.slug} event={ev} variant={now.items.length === 1 ? "featured" : "row"} />)}
            </div>
          </Container>
        </Section>
      )}

      {page === 1 && (
        <Section padding="default" variant={now.items.length ? "tinted" : "default"}>
          <Container>
            <div className="evsec__head">
              <h2>Coming up</h2>
              {next.total > next.items.length && <Link href="/events/calendar" className="evsec__count">All {next.total} on the calendar →</Link>}
            </div>
            {next.items.length ? (
              <div className="evgrid evgrid--two">{next.items.map((ev) => <EventCard key={ev.slug} event={ev} variant="row" />)}</div>
            ) : (
              <p style={{ color: "var(--psf-ink-500)", margin: 0 }}>Dates of the next exhibitions will be published here. Each expo below shows when it usually happens.</p>
            )}
            {series.items.length > 0 && (
              <div style={{ marginTop: "var(--s-6)" }}>
                <Eyebrow>Our exhibitions</Eyebrow>
                <div className="evchips" style={{ marginTop: "var(--s-3)" }}>
                  {series.items.map((s) => (
                    <Link key={s.series_key} href={s.series_key === "ritf-expo" ? "/events/ritf-expo" : `/events/series/${s.series_key}`} className="evchip">
                      <strong>{s.short_name || s.name}</strong>
                      <small>{s.usual_months ? `Usually ${s.usual_months}` : "Dates announced each year"}{s.usual_venue ? ` · ${s.usual_venue}` : ""}</small>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </Container>
        </Section>
      )}

      {done.items.length > 0 && (
        <Section padding="default" variant="tinted">
          <Container>
            <div className="evsec__head">
              <h2>Completed exhibitions</h2>
              <span className="evsec__count">{done.total} in the archive{done.pages > 1 ? ` · page ${page} of ${done.pages}` : ""}</span>
            </div>
            <div className="evgrid evgrid--two">{done.items.map((ev) => <EventCard key={ev.slug} event={ev} variant="row" />)}</div>
            <Pager page={page} pages={done.pages} href={(n) => `/events/exhibitions${n > 1 ? `?page=${n}` : ""}`} label="Completed exhibitions" />
          </Container>
        </Section>
      )}

      {nothing && (
        <Section padding="loose">
          <Container><p style={{ textAlign: "center", color: "var(--psf-ink-500)" }}>No exhibitions to show right now. Check back soon.</p></Container>
        </Section>
      )}
    </>
  );
}
