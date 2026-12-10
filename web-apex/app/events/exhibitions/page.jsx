import Link from "next/link";
import { api } from "@/lib/api";
import PageHero from "@/components/common/PageHero";
import Section from "@/components/common/Section";
import Container from "@/components/common/Container";
import Eyebrow from "@/components/common/Eyebrow";
import EventCard from "@/components/events/EventCard";
import ExpoCard from "@/components/events/ExpoCard";
import Pager from "@/components/events/Pager";
import "@/components/events/EventCard.css";

export const metadata = {
  title: "Exhibitions",
  description: "PSF exhibitions: the Rwanda International Trade Fair, provincial expos and regional shows, happening now, coming up and completed.",
};
export const revalidate = 120;
const PER_PAGE = 6;
// GUIDE-024: the five provincial expos first (four provinces + Kigali City, where RITF is held), then the other expos.
const MAIN = [
  ["southern-expo", "Southern Province"],
  ["ritf-expo", "Kigali City"],
  ["eastern-expo", "Eastern Province"],
  ["northern-expo", "Northern Province"],
  ["western-expo", "Western Province"],
];

export default async function ExhibitionsPage({ searchParams }) {
  const sp = (await searchParams) || {};
  const page = Math.max(1, parseInt(sp.page, 10) || 1);
  const none = { items: [], total: 0, pages: 0 };
  const safe = (p) => p.catch(() => none);
  const year = new Date().getFullYear();
  const [now, next, done, series, all] = await Promise.all([
    safe(api.events({ kind: "exhibition", status: "ongoing", limit: 6 })),
    safe(api.events({ kind: "exhibition", status: "future", limit: PER_PAGE })),
    safe(api.events({ kind: "exhibition", status: "past", limit: PER_PAGE, page })),
    safe(api.eventSeries("exhibition")),
    safe(api.events({ kind: "exhibition", status: "all", limit: 50 })),
  ]);
  // This year's exhibitions, date by date (completed, happening, coming, date to be confirmed)
  const thisYear = (all.items || [])
    .filter((e) => e.start_at && new Date(e.start_at).getFullYear() === year)
    .sort((a, b) => new Date(a.start_at) - new Date(b.start_at));
  const today = Date.now();
  const phase = (e) => {
    const s = new Date(e.start_at).getTime(), end = e.end_at ? new Date(e.end_at).getTime() : s + 86400000;
    if (end < today) return ["done", "Completed"];          // a past event's dates are known: never "to be confirmed"
    if (e.date_tbc) return ["tbc", "Date to be confirmed"];
    if (s <= today) return ["now", "Happening now"];
    return ["next", "Coming up"];
  };
  const day = (e) => new Date(e.start_at).toLocaleDateString("en-GB", e.date_tbc
    ? { month: "long", timeZone: "Africa/Kigali" } : { day: "numeric", month: "short", timeZone: "Africa/Kigali" });
  const nothing = !now.items.length && !next.items.length && !done.items.length && !series.items.length;
  // per series: the edition happening now / next, otherwise the latest one
  const pick = (key) => {
    const evs = (all.items || []).filter((e) => e.series === key && e.start_at);
    const up = evs.filter((e) => new Date(e.end_at || e.start_at).getTime() >= today)
      .sort((a, b) => new Date(a.start_at) - new Date(b.start_at));
    return up[0] || evs.sort((a, b) => new Date(b.start_at) - new Date(a.start_at))[0] || null;
  };
  const byKey = Object.fromEntries((series.items || []).map((s) => [s.series_key, s]));
  const mainKeys = new Set(MAIN.map(([k]) => k));
  const mainCards = MAIN.filter(([k]) => byKey[k] || pick(k)).map(([k, region]) => ({ key: k, region, series: byKey[k], event: pick(k) }));
  const otherSeries = (series.items || []).filter((s) => !mainKeys.has(s.series_key))
    .map((s) => ({ key: s.series_key, series: s, event: pick(s.series_key) }));
  const loose = (all.items || []).filter((e) => !e.series && e.start_at && new Date(e.end_at || e.start_at).getTime() >= today)
    .map((e) => ({ key: e.slug, event: e }));
  const otherCards = [...otherSeries, ...loose];
  return (
    <>
      <PageHero
        title="Exhibitions"
        kicker="Trade showcases"
        subtitle="The Rwanda International Trade Fair, the provincial expos and regional shows: buyers, sellers and partners under one roof."
        breadcrumb={[{ label: "Events", href: "/events" }, { label: "Exhibitions" }]}
      />

      {page === 1 && mainCards.length > 0 && (
        <Section padding="default">
          <Container>
            <div className="evsec__head"><h2>Provincial expos</h2><span className="evsec__count">Four provinces and Kigali City</span></div>
            <div className="expo-grid">
              {mainCards.map((c) => <ExpoCard key={c.key} series={c.series} event={c.event} region={c.region} />)}
            </div>
          </Container>
        </Section>
      )}

      {page === 1 && otherCards.length > 0 && (
        <Section padding="default" variant="tinted">
          <Container>
            <div className="evsec__head"><h2>Other exhibitions</h2></div>
            <div className="expo-grid">
              {otherCards.map((c) => <ExpoCard key={c.key} series={c.series} event={c.event} />)}
            </div>
          </Container>
        </Section>
      )}

      {page === 1 && thisYear.length > 0 && (
        <Section padding="tight">
          <Container>
            <div className="evsec__head"><h2>{year}, date by date</h2></div>
            <ol className="ev-year">
              {thisYear.map((e) => {
                const [k, label] = phase(e);
                return (
                  <li key={e.slug} className={`ev-year__item ev-year__item--${k}`}>
                    <span className="ev-year__date">{day(e)}</span>
                    <Link href={`/events/${e.slug}`} className="ev-year__title">{e.title_en || e.title}</Link>
                    <span className="ev-year__where">{e.venue || e.location_summary || e.location_name || ""}</span>
                    <span className={`ev-year__pill ev-year__pill--${k}`}>{label}</span>
                  </li>
                );
              })}
            </ol>
          </Container>
        </Section>
      )}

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
