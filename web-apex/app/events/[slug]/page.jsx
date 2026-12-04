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
  const registrationUrl = ev.registration_url || null;
  const posters = ev.event_id ? (await api.eventPosters(ev.event_id).catch(() => ({ items: [] }))).items || [] : [];

  return (
    <>
      <PageHero
        title={title}
        kicker={eventPhase(ev) === "ongoing" ? "Happening now" : TYPE_LABEL[ev.event_type] || "Event"}
        subtitle={subtitle}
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
                <div
                  style={{
                    position: "relative",
                    aspectRatio: "16 / 9",
                    borderRadius: "var(--radius-lg)",
                    overflow: "hidden",
                    marginBottom: "var(--s-5)",
                  }}
                >
                  <Image
                    src={cover}
                    alt={title}
                    fill
                    sizes="(max-width: 1024px) 100vw, 65vw"
                    style={{ objectFit: "cover" }}
                    priority
                  />
                </div>
              )}

              {description && (
                <ContentArticle
                  markdown={resolveMarkdownMedia(description)}
                  maxWidth="100%"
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
                    external
                    variant="primary"
                    size="md"
                    fullWidth
                    iconRight={<Icon name="arrowUpRight" size={16} />}
                  >
                    Register
                  </Button>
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
          {/* Step 16 (GUIDE-026): feedback on exhibitions that are on now or coming up */}
          {feedbackOpen(ev) && (
            <ExpoFeedback slug={ev.slug} title={ev.title_en || ev.title} phase={eventPhase(ev)} />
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
