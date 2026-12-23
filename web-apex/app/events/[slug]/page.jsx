import { notFound } from "next/navigation";
import { shareMeta } from "@/lib/seo";
import Image from "next/image";
import { api } from "@/lib/api";
import Link from "next/link";
import Section from "@/components/common/Section";
import Container from "@/components/common/Container";
import Button from "@/components/common/Button";
import Icon from "@/components/common/Icon";
import ContentArticle from "@/components/common/ContentArticle";
import { resolveMediaUrl, resolveMarkdownMedia } from "@/lib/media";
import { eventWhen, eventPhase, feedbackOpen, dayOfEvent } from "@/lib/event-dates";
import ExpoFeedback from "@/components/events/ExpoFeedback";
import L, { LBlock } from "@/components/common/L";
import RegisterQR from "@/components/events/RegisterQR";
import LineUp from "@/components/events/LineUp";
import Countdown from "@/components/events/Countdown";
import ShareRow from "@/components/events/ShareRow";
import "./event-page.css";
import { SITE } from "@/config/site";

const TYPE_LABEL = { exhibition: "Exhibition", ritf_expo: "RITF Expo", gbf: "Business forum", forum: "Business forum", conference: "Conference",
  workshop: "Workshop", webinar: "Webinar", meeting: "Meeting", trade_mission: "Trade mission", ceremony: "Ceremony", other: "Event" };

export async function generateMetadata({ params }) {
  const { slug } = await params;
  try {
    const ev = await api.event(slug);
    return shareMeta({
      title: ev.title_en || ev.title,
      description: ev.subtitle_en || ev.subtitle || ev.description_en,
      image: ev.cover_image_path,
      path: `/events/${slug}`,
      type: "article",
    });
  } catch {
    return { title: "Event" };
  }
}


function isUsable(p) {
  return (
    typeof p === "string" &&
    p.length > 1 &&
    (p.startsWith("/") || p.startsWith("http"))
  );
}

export default async function EventDetailPage({ params }) {
  const { slug } = await params;

  let ev;
  try {
    ev = await api.event(slug);
  } catch (e) {
    if (e?.status === 404) notFound();
    throw e;
  }

  // Field fallbacks — works whether schema outputs starts_at or start_at, etc.
  const title = ev.title_en || ev.title || "Event";
  const subtitle = ev.subtitle_en || ev.subtitle || null;
  const venue = ev.location_name || ev.venue || null;
  const address = ev.location_address || ev.address || null;
  const cover = resolveMediaUrl(ev.cover_image_path);
  const description = ev.description_en || ev.description || "";
  // GUIDE-029: registration = external link (Google Form, partner site) or PSF's own form at /events/<slug>/register
  const selfReg = ev.registration_mode === "self";
  const registrationUrl = selfReg ? `/events/${ev.slug}/register` : ev.registration_mode !== "none" ? ev.registration_url || null : null;
  const posters = ev.event_id ? (await api.eventPosters(ev.event_id).catch(() => ({ items: [] }))).items || [] : [];

  const phase = eventPhase(ev);
  const hasLineup = (ev.programme || []).length > 0;
  const kindLabel = TYPE_LABEL[ev.event_type] || "Event";
  const mapUrl = venue ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([venue, address].filter(Boolean).join(", "))}` : null;
  const showFb = feedbackOpen(ev);
  // "Day 9 of 21" while it runs (Kigali calendar days)
  const { n: dayN, total } = dayOfEvent(ev) || { n: 1, total: 1 };

  return (
    <>
      <header className={`evh evh--${phase}`}>
        {isUsable(cover) && <Image src={cover} alt="" aria-hidden="true" fill sizes="100vw" className="evh__bg" priority />}
        <div className="evh__shade" />
        <Container>
          <nav className="evh__crumb" aria-label="Breadcrumb">
            <Link href="/">Home</Link><span>›</span><Link href="/events">Events</Link>
            {["exhibition", "ritf_expo"].includes(ev.event_type) && <><span>›</span><Link href="/events/exhibitions">Exhibitions</Link></>}
          </nav>
          <div className="evh__grid">
            <div className="evh__text">
              <div className="evh__tags">
                {phase === "ongoing" ? <span className="evh__live"><i /> Live now{total > 1 ? ` · day ${dayN} of ${total}` : ""}</span>
                  : phase === "past" ? <span className="evh__tag evh__tag--past">Completed</span>
                  : <span className="evh__tag">Coming up</span>}
                <span className="evh__tag evh__tag--kind">{kindLabel}</span>
              </div>
              <h1 className="evh__title"><L en={title} fr={ev.title_fr} /></h1>
              {subtitle && <p className="evh__sub"><L en={subtitle} fr={ev.subtitle_fr} /></p>}
              <ul className="evh__facts">
                <li><Icon name="calendar" size={16} /> {eventWhen(ev)}</li>
                {venue && <li><Icon name="mapPin" size={16} /> {venue}</li>}
              </ul>
              {phase === "upcoming" && !ev.date_tbc && <Countdown to={ev.starts_at || ev.start_at} />}
              <div className="evh__ctas">
                {registrationUrl && phase !== "past" && (
                  <Button href={registrationUrl} external={!selfReg} variant="primary" size="md" iconRight={<Icon name={selfReg ? "arrowRight" : "arrowUpRight"} size={16} />}>Register</Button>
                )}
                {hasLineup && <a className="evh__btn" href="#programme"><Icon name="star" size={15} /> Line-up</a>}
                {showFb && <a className="evh__btn" href="#feedback"><Icon name="chat" size={15} /> {phase === "past" ? "Share your experience" : "Give feedback"}</a>}
              </div>
            </div>
            {isUsable(cover) && (
              <div className="evh__poster">
                <Image src={cover} alt={title} fill sizes="(max-width: 900px) 100vw, 40vw" style={{ objectFit: "contain" }} priority />
              </div>
            )}
          </div>
        </Container>
      </header>

      <Section padding="tight">
        <Container>
          <div className="evd">
            <div className="evd__main">
              {hasLineup && (
                <div id="programme" className="evd__card">
                  <LineUp items={ev.programme} updatedAt={ev.programme_updated_at} />
                </div>
              )}

              {description ? (
                <div className="evd__card">
                  <h2 className="evd__h">About this {["exhibition", "ritf_expo"].includes(ev.event_type) ? "expo" : "event"}</h2>
                  <LBlock
                    en={<ContentArticle markdown={resolveMarkdownMedia(description)} maxWidth="100%" />}
                    fr={ev.description_fr ? <ContentArticle markdown={resolveMarkdownMedia(ev.description_fr)} maxWidth="100%" /> : null}
                  />
                </div>
              ) : !hasLineup && (
                <div className="evd__card evd__card--empty">
                  <L en={ev.subtitle_en || ev.subtitle || "Full programme details will be published here soon."} fr={ev.subtitle_fr || "Le programme détaillé sera publié ici prochainement."} />
                </div>
              )}

              {showFb && (
                <ExpoFeedback slug={ev.slug} title={ev.title_en || ev.title} phase={phase} eventType={ev.event_type}
                  qrUrl={`${SITE.url}/events/${ev.slug}#feedback`} form={ev.feedback_form || {}} />
              )}
            </div>

            <aside className="evd__side">
              <div className="evd__card evd__facts">
                <div className="evd__fact"><span>When</span><b><Icon name="calendar" size={15} color="#047857" /> {eventWhen(ev)}</b></div>
                {venue && (
                  <div className="evd__fact"><span>Venue</span>
                    <b><Icon name="mapPin" size={15} color="#047857" /> {venue}</b>
                    {address && <small>{address}</small>}
                    {mapUrl && <a href={mapUrl} target="_blank" rel="noopener noreferrer" className="evd__map">Open in Maps →</a>}
                  </div>
                )}
                {ev.organisers && <div className="evd__fact"><span>Organised by</span><b><Icon name="users" size={15} color="#047857" /> {ev.organisers}</b></div>}
                {(ev.contact_email || ev.contact_phone) && (
                  <div className="evd__fact"><span>Contact</span>
                    {ev.contact_email && <a href={`mailto:${ev.contact_email}`}><Icon name="mail" size={14} color="#047857" /> {ev.contact_email}</a>}
                    {ev.contact_phone && <a href={`tel:${ev.contact_phone.replace(/\s+/g, "")}`}><Icon name="phone" size={14} color="#047857" /> {ev.contact_phone}</a>}
                  </div>
                )}
                {registrationUrl && phase !== "past" && (
                  <div className="evd__fact">
                    <Button href={registrationUrl} external={!selfReg} variant="primary" size="md" fullWidth iconRight={<Icon name={selfReg ? "arrowRight" : "arrowUpRight"} size={16} />}>Register</Button>
                    {selfReg && <div style={{ marginTop: 10, textAlign: "center" }}><RegisterQR url={`${SITE.url}/events/${ev.slug}/register`} size={96} /></div>}
                  </div>
                )}
                {posters.length > 0 && (
                  <div className="evd__fact"><span>Poster</span>
                    {posters.map((p) => <a key={p.slug} href={`/posters/${p.slug}`}><Icon name="download" size={14} /> {p.title}</a>)}
                  </div>
                )}
                <div className="evd__fact"><span>Share</span><ShareRow url={`${SITE.url}/events/${ev.slug}`} title={title} /></div>
              </div>
            </aside>
          </div>
        </Container>
      </Section>
    </>
  );
}
