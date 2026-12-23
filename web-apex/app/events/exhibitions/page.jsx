import Link from "next/link";
import { api } from "@/lib/api";
import PageHero from "@/components/common/PageHero";
import Section from "@/components/common/Section";
import Container from "@/components/common/Container";
import EventCard from "@/components/events/EventCard";
import ExpoCard from "@/components/events/ExpoCard";
import Pager from "@/components/events/Pager";
import "@/components/events/EventCard.css";
import Icon from "@/components/common/Icon";
import Image from "next/image";
import { resolveMediaUrl } from "@/lib/media";
import { eventWhen, feedbackOpen, eventPhase, effectiveEnd, dayOfEvent } from "@/lib/event-dates";
import LineUp from "@/components/events/LineUp";
import "./exhibitions.css";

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
  // GUIDE-031-Fix2: one rule with the API: an expo is on until the end of its last day (or of its programme).
  const endMs = (e) => effectiveEnd(e)?.getTime() ?? 0;
  const phase = (e) => {
    const p = eventPhase(e);
    if (p === "past") return ["done", "Completed"];          // a past event's dates are known: never "to be confirmed"
    if (e.date_tbc) return ["tbc", "Date to be confirmed"];
    return p === "ongoing" ? ["now", "Happening now"] : ["next", "Coming up"];
  };
  const day = (e) => new Date(e.start_at).toLocaleDateString("en-GB", e.date_tbc
    ? { month: "long", timeZone: "Africa/Kigali" } : { day: "numeric", month: "short", timeZone: "Africa/Kigali" });
  const nothing = !now.items.length && !next.items.length && !done.items.length && !series.items.length;
  // per series: the edition happening now / next, otherwise the latest one
  const pick = (key) => {
    const evs = (all.items || []).filter((e) => e.series === key && e.start_at);
    const up = evs.filter((e) => endMs(e) >= today)
      .sort((a, b) => new Date(a.start_at) - new Date(b.start_at));
    return up[0] || evs.sort((a, b) => new Date(b.start_at) - new Date(a.start_at))[0] || null;
  };
  const byKey = Object.fromEntries((series.items || []).map((s) => [s.series_key, s]));
  const REGION = Object.fromEntries(MAIN);
  // GUIDE-031: one card per expo, never twice. Each card says what it is: RITF or Provincial (or Exhibition).
  const kindOf = (key, ev) => {
    if (key === "ritf-expo" || (ev?.slug || "").startsWith("ritf")) return ["RITF", "Kigali City"];
    if (REGION[key]) return ["Provincial", REGION[key]];
    return ["Exhibition", null];
  };
  const cards = [
    ...(series.items || []).map((s) => ({ key: s.series_key, series: s, event: pick(s.series_key) })),
    ...MAIN.filter(([k]) => !byKey[k] && pick(k)).map(([k]) => ({ key: k, event: pick(k) })),
    ...(all.items || []).filter((e) => !e.series && e.start_at && endMs(e) >= today)
      .map((e) => ({ key: e.slug, event: e })),
  ].map((c) => {
    const [kind, region] = kindOf(c.key, c.event);
    const ev = c.event;
    const s = ev?.start_at ? new Date(ev.start_at).getTime() : null;
    const end = ev && s !== null ? endMs(ev) : null;
    // order: on now → coming up (soonest first) → dates not set yet → completed (latest first)
    const rank = !ev || s === null ? 2 : end < today ? 3 : s <= today ? 0 : 1;
    return { ...c, kind, region, rank, s: s || 0 };
  }).sort((a, b) => a.rank - b.rank || (a.rank === 3 ? b.s - a.s : a.s - b.s));
  // Spotlight: what is on now, otherwise the next one coming
  const live = cards.filter((c) => c.rank === 0 && c.event);
  const spot = live.length ? live : cards.filter((c) => c.rank === 1 && c.event).slice(0, 1);
  const spotSlugs = new Set(spot.map((c) => c.event.slug));
  const listCards = cards.filter((c) => !c.event || !spotSlugs.has(c.event.slug));
  // Earlier editions = completed events that are not already one of the cards
  const shown = new Set(cards.filter((c) => c.event).map((c) => c.event.slug));
  const earlier = (done.items || []).filter((e) => !shown.has(e.slug));
  const daysTo = (e) => Math.max(0, Math.ceil((new Date(e.start_at).getTime() - today) / 86400000));
  const dayOf = (e) => dayOfEvent(e);
  const lineups = spot.filter((c) => (c.event.programme || []).length > 0);
  return (
    <>
      <PageHero
        title="Exhibitions"
        kicker="Trade showcases"
        subtitle="The Rwanda International Trade Fair and the provincial expos: buyers, sellers and partners under one roof."
        breadcrumb={[{ label: "Events", href: "/events" }, { label: "Exhibitions" }]}
      />

      {page === 1 && spot.length > 0 && (
        <Section padding="tight">
          <Container>
            <div className="xstage">
              {spot.map(({ event: ev, kind, region }, idx) => {
                const cover = resolveMediaUrl(ev.cover_image_path);
                const on = live.length > 0;
                const d = on ? dayOf(ev) : null;
                const hasLineup = (ev.programme || []).length > 0;
                return (
                  <article key={ev.slug} className={`xspot${on ? " xspot--live" : ""}`}>
                    <Link href={`/events/${ev.slug}`} className="xspot__media" aria-label={ev.title_en || ev.title}>
                      {cover ? (
                        <>
                          <Image src={cover} alt="" aria-hidden="true" fill sizes="30vw" className="xspot__blur" />
                          <Image src={cover} alt="" fill sizes="(max-width: 900px) 100vw, 50vw" style={{ objectFit: "contain" }} priority={idx === 0} />
                        </>
                      ) : <span className="xspot__fallback"><Icon name="calendar" size={40} color="#10b981" /></span>}
                      {on && <span className="xspot__livebadge"><i /> Live now</span>}
                    </Link>
                    <div className="xspot__body">
                      <div className="xspot__tags">
                        {!on && <span className="xspot__state">{`Next · in ${daysTo(ev)} day${daysTo(ev) === 1 ? "" : "s"}`}</span>}
                        <span className={`xbadge xbadge--${kind.toLowerCase()}`}>{kind}</span>
                        {region && <span className="xspot__region">{region}</span>}
                      </div>
                      <h2 className="xspot__title"><Link href={`/events/${ev.slug}`}>{ev.title_en || ev.title}</Link></h2>
                      {ev.subtitle_en && <p className="xspot__text">{ev.subtitle_en}</p>}
                      <ul className="xspot__facts">
                        <li><Icon name="calendar" size={15} /><span>{eventWhen(ev)}</span></li>
                        <li><Icon name="mapPin" size={15} /><span>{ev.venue || ev.location_summary || "Venue to be announced"}</span></li>
                      </ul>
                      {d && d.total > 1 && (
                        <div className="xspot__progress" aria-label={`Day ${d.n} of ${d.total}`}>
                          <div className="xspot__bar"><span style={{ width: `${d.pct}%` }} /></div>
                          <small>Day {d.n} of {d.total}</small>
                        </div>
                      )}
                      <div className="xspot__ctas">
                        <Link href={`/events/${ev.slug}`} className="xspot__cta">Event details <Icon name="arrowRight" size={14} /></Link>
                        {hasLineup && <a href={`#lineup-${ev.slug}`} className="xspot__ghost"><Icon name="star" size={14} /> Line-up</a>}
                        {feedbackOpen(ev) && <Link href={`/events/${ev.slug}#feedback`} className="xspot__fb"><Icon name="chat" size={14} /> Feedback</Link>}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </Container>
        </Section>
      )}

      {page === 1 && lineups.map(({ event: ev }) => (
        <Section key={`lu-${ev.slug}`} padding="tight">
          <Container>
            <div id={`lineup-${ev.slug}`} className="xlineup">
              <LineUp items={ev.programme} updatedAt={ev.programme_updated_at}
                title={lineups.length > 1 ? `${ev.title_en || ev.title}: line-up` : "Programme & line-up"} />
            </div>
          </Container>
        </Section>
      ))}

      {page === 1 && listCards.length > 0 && (
        <Section padding="tight" variant="tinted">
          <Container>
            <div className="evsec__head"><h2>{spot.length ? "All expos" : "Our expos"}</h2><span className="evsec__count">On now and coming up first, then completed</span></div>
            <div className="expo-grid">
              {listCards.map((c) => <ExpoCard key={c.key} series={c.series} event={c.event} region={c.region ? `${c.kind} · ${c.region}` : c.kind} />)}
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

      {earlier.length > 0 && (
        <Section padding="tight" variant={page === 1 ? "tinted" : "default"}>
          <Container>
            <div className="evsec__head">
              <h2>Earlier editions</h2>
              <span className="evsec__count">{done.pages > 1 ? `page ${page} of ${done.pages}` : ""}</span>
            </div>
            <div className="evgrid evgrid--two">{earlier.map((ev) => <EventCard key={ev.slug} event={ev} variant="row" />)}</div>
            <Pager page={page} pages={done.pages} href={(n) => `/events/exhibitions${n > 1 ? `?page=${n}` : ""}`} label="Earlier editions" />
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
