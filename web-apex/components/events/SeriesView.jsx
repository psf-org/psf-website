import Section from "@/components/common/Section";
import Container from "@/components/common/Container";
import Eyebrow from "@/components/common/Eyebrow";
import EventCard from "./EventCard";
import NextEditionCard from "./NextEditionCard";
import Pager from "./Pager";
import Link from "next/link";
import { eventPhase, feedbackOpen } from "@/lib/event-dates";
import "./EventCard.css";

/** One recurring event: the edition happening now or coming next, the intro, then past editions (6 per page). */
export default function SeriesView({ data, basePath, intro, cta }) {
  const { series, upcoming = [], past = [], page = 1, pages = 0, past_total = 0, next_estimate: estimate } = data;
  const [next, ...more] = upcoming;
  const live = next && eventPhase(next) === "ongoing";
  return (
    <>
      <Section padding="default">
        <Container>
          {next ? (
            <>
              <Eyebrow>{live ? "Happening now" : "Next edition"}</Eyebrow>
              <h2 style={{ margin: "0 0 var(--s-5)" }}>{live ? `${series.short_name || series.name} is on` : "Coming up"}</h2>
              <EventCard event={next} variant="featured" />
              {feedbackOpen(next) && (
                <p className="evsec__fb">
                  <Link href={`/events/${next.slug}#feedback`}>Give feedback on {series.short_name || series.name} →</Link>
                  <span>ideas, problems, questions or "I want to exhibit"</span>
                </p>
              )}
            </>
          ) : (
            <NextEditionCard series={series} estimate={estimate} lastEvent={past[0]} ctaHref={cta?.href} ctaLabel={cta?.label} />
          )}
          {!next && !estimate && (
            <p style={{ textAlign: "center", color: "var(--psf-ink-500)" }}>The next edition will be announced here.</p>
          )}
        </Container>
      </Section>
      {intro && (
        <Section padding="default" variant="tinted">
          <Container><div style={{ maxWidth: 760, margin: "0 auto" }}>{intro}</div></Container>
        </Section>
      )}
      {more.length > 0 && (
        <Section padding="default">
          <Container>
            <h2 style={{ marginBottom: "var(--s-5)" }}>Also coming up</h2>
            <div className="evgrid evgrid--two">{more.map((ev) => <EventCard key={ev.slug} event={ev} variant="row" />)}</div>
          </Container>
        </Section>
      )}
      {past.length > 0 && (
        <Section padding="default">
          <Container>
            <div className="evsec__head">
              <h2>Past editions</h2>
              <span className="evsec__count">{past_total} edition{past_total === 1 ? "" : "s"}</span>
            </div>
            <div className="evgrid evgrid--two">{past.map((ev) => <EventCard key={ev.slug} event={ev} variant="row" />)}</div>
            {past[0] && feedbackOpen(past[0]) && (
              <p className="evsec__fb"><Link href={`/events/${past[0].slug}#feedback`}>Were you at {past[0].title_en}? Share your experience →</Link></p>
            )}
            <Pager page={page} pages={pages} href={(n) => `${basePath}${n > 1 ? `?page=${n}` : ""}`} label="Past editions" />
          </Container>
        </Section>
      )}
    </>
  );
}
