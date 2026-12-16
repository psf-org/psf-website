import { notFound } from "next/navigation";
import { shareMeta } from "@/lib/seo";
import Image from "next/image";
import { api } from "@/lib/api";
import PageHero from "@/components/common/PageHero";
import Section from "@/components/common/Section";
import Container from "@/components/common/Container";
import Eyebrow from "@/components/common/Eyebrow";
import Button from "@/components/common/Button";
import Icon from "@/components/common/Icon";
import ContentArticle from "@/components/common/ContentArticle";
import { resolveMediaUrl, resolveMarkdownMedia } from "@/lib/media";
import { eventWhen, eventPhase, feedbackOpen } from "@/lib/event-dates";
import ExpoFeedback from "@/components/events/ExpoFeedback";
import L, { LBlock } from "@/components/common/L";
import RegisterQR from "@/components/events/RegisterQR";
import Programme from "@/components/events/Programme";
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

  return (
    <>
      <PageHero
        title={<L en={title} fr={ev.title_fr} />}
        kicker={eventPhase(ev) === "ongoing" ? "Happening now" : TYPE_LABEL[ev.event_type] || "Event"}
        subtitle={subtitle ? <L en={subtitle} fr={ev.subtitle_fr} /> : null}
        breadcrumb={[{ label: "Events", href: "/events" }, { label: title }]}
      />

      <Section padding="default">
        <Container>
          <div
            style={{
              display: "grid",
              gap: "var(--s-7)",
              gridTemplateColumns: "minmax(0, 1fr) 320px",
            }}
            className="event-detail-grid"
          >
            <div>
              {isUsable(cover) && (
                <div className="ev-cover">
                  {/* GUIDE-029: any picture shape fits the same 16:9 frame: blurred fill behind, whole picture in front */}
                  <Image src={cover} alt="" aria-hidden="true" fill sizes="40vw" className="ev-cover__blur" />
                  <Image
                    src={cover}
                    alt={title}
                    fill
                    sizes="(max-width: 1024px) 100vw, 65vw"
                    style={{ objectFit: "contain" }}
                    priority
                  />
                </div>
              )}

              {!description && !isUsable(cover) && (
                <div style={{ padding: "var(--s-6)", border: "1px dashed var(--psf-ink-100)", borderRadius: "var(--radius-lg)", color: "var(--psf-ink-500)" }}>
                  <L en={ev.subtitle_en || ev.subtitle || "Full programme details will be published here soon."} fr={ev.subtitle_fr || "Le programme détaillé sera publié ici prochainement."} />
                </div>
              )}

              {description && (
                <LBlock
                  en={<ContentArticle markdown={resolveMarkdownMedia(description)} maxWidth="100%" />}
                  fr={ev.description_fr ? <ContentArticle markdown={resolveMarkdownMedia(ev.description_fr)} maxWidth="100%" /> : null}
                />
              )}
            </div>

            <aside
              style={{
                background: "white",
                border: "1px solid var(--psf-ink-100)",
                borderRadius: "var(--radius-lg)",
                padding: "var(--s-5)",
                alignSelf: "start",
                position: "sticky",
                top: 100,
              }}
            >
              <Eyebrow>Event Details</Eyebrow>

              <div
                style={{
                  marginTop: "var(--s-4)",
                  display: "flex",
                  flexDirection: "column",
                  gap: "var(--s-3)",
                }}
              >
                <div>
                  <div
                    style={{
                      fontSize: 12,
                      color: "var(--psf-ink-500)",
                      marginBottom: 4,
                    }}
                  >
                    WHEN
                  </div>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 8,
                      fontSize: 14,
                      color: "var(--psf-ink-900)",
                    }}
                  >
                    <Icon name="calendar" size={16} color="#047857" />
                    <span>{eventWhen(ev)}</span>
                  </div>
                </div>

                {ev.organisers && (
                  <div>
                    <div style={{ fontSize: 12, color: "var(--psf-ink-500)", marginBottom: 4 }}>ORGANISED BY</div>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 14, color: "var(--psf-ink-900)" }}>
                      <Icon name="users" size={16} color="#047857" />
                      <span>{ev.organisers}</span>
                    </div>
                  </div>
                )}

                {venue && (
                  <div>
                    <div
                      style={{
                        fontSize: 12,
                        color: "var(--psf-ink-500)",
                        marginBottom: 4,
                      }}
                    >
                      VENUE
                    </div>
                    <div
                      style={{
                        display: "flex",
                        alignItems: "flex-start",
                        gap: 8,
                        fontSize: 14,
                        color: "var(--psf-ink-900)",
                      }}
                    >
                      <Icon name="mapPin" size={16} color="#047857" />
                      <span>
                        {venue}
                        {address && (
                          <>
                            <br />
                            <small style={{ color: "var(--psf-ink-500)" }}>
                              {address}
                            </small>
                          </>
                        )}
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {registrationUrl && (
                <div
                  style={{
                    marginTop: "var(--s-5)",
                    paddingTop: "var(--s-4)",
                    borderTop: "1px solid var(--psf-ink-100)",
                  }}
                >
                  <Button
                    href={registrationUrl}
                    external={!selfReg}
                    variant="primary"
                    size="md"
                    fullWidth
                    iconRight={<Icon name={selfReg ? "arrowRight" : "arrowUpRight"} size={16} />}
                  >
                    Register
                  </Button>
                  {selfReg && (
                    <div style={{ marginTop: "var(--s-4)", textAlign: "center" }}>
                      <RegisterQR url={`${SITE.url}/events/${ev.slug}/register`} size={104} />
                    </div>
                  )}
                </div>
              )}
              {(ev.contact_email || ev.contact_phone) && (
                <div style={{ marginTop: "var(--s-5)", paddingTop: "var(--s-4)", borderTop: "1px solid var(--psf-ink-100)", display: "grid", gap: 6, fontSize: 14 }}>
                  <div style={{ fontSize: 12, color: "var(--psf-ink-500)" }}>CONTACT</div>
                  {ev.contact_email && <a href={`mailto:${ev.contact_email}`} style={{ display: "inline-flex", gap: 8, alignItems: "center" }}><Icon name="mail" size={15} color="#047857" />{ev.contact_email}</a>}
                  {ev.contact_phone && <a href={`tel:${ev.contact_phone.replace(/\s+/g, "")}`} style={{ display: "inline-flex", gap: 8, alignItems: "center" }}><Icon name="phone" size={15} color="#047857" />{ev.contact_phone}</a>}
                </div>
              )}
              {feedbackOpen(ev) && (
                <div style={{ marginTop: "var(--s-5)", paddingTop: "var(--s-4)", borderTop: "1px solid var(--psf-ink-100)" }}>
                  <Button href="#feedback" variant={registrationUrl ? "outline" : "primary"} size="md" fullWidth iconRight={<Icon name="chat" size={16} />}>
                    {eventPhase(ev) === "past" ? "Share your experience" : "Give feedback"}
                  </Button>
                  <p style={{ fontSize: 12, color: "var(--psf-ink-500)", margin: "8px 0 0" }}>Ideas, praise, problems or questions: the organising team reads every message.</p>
                </div>
              )}
              {posters.length > 0 && (
                <div style={{ marginTop: "var(--s-5)", paddingTop: "var(--s-4)", borderTop: "1px solid var(--psf-ink-100)", display: "grid", gap: 8 }}>
                  <div style={{ fontSize: 12, color: "var(--psf-ink-500)" }}>POSTER</div>
                  {posters.map((p) => (
                    <a key={p.slug} href={`/posters/${p.slug}`} style={{ display: "inline-flex", alignItems: "center", gap: 8, fontWeight: 600, color: "var(--psf-green-700)" }}>
                      <Icon name="download" size={16} /> {p.title} — view and download
                    </a>
                  ))}
                </div>
              )}
            </aside>
          </div>
          {(ev.programme || []).length > 0 && (
            <div id="programme" style={{ marginTop: "var(--s-8)" }}>
              <Programme items={ev.programme} updatedAt={ev.programme_updated_at} />
            </div>
          )}
          {/* Step 16 (GUIDE-026): feedback on exhibitions that are on now or coming up */}
          {feedbackOpen(ev) && (
            <ExpoFeedback slug={ev.slug} title={ev.title_en || ev.title} phase={eventPhase(ev)} eventType={ev.event_type}
              qrUrl={`${SITE.url}/events/${ev.slug}#feedback`} />
          )}
        </Container>
      </Section>

      <style>{`
        @media (max-width: 1024px) {
          .event-detail-grid { grid-template-columns: 1fr !important; }
        }
      `}</style>
    </>
  );
}
