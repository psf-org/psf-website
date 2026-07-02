import { notFound } from "next/navigation";
import Image from "next/image";
import { api } from "@/lib/api";
import PageHero from "@/components/common/PageHero";
import Section from "@/components/common/Section";
import Container from "@/components/common/Container";
import Eyebrow from "@/components/common/Eyebrow";
import Button from "@/components/common/Button";
import Icon from "@/components/common/Icon";
import ContentArticle from "@/components/common/ContentArticle";

export async function generateMetadata({ params }) {
  try {
    const ev = await api.event(params.slug);
    return { title: ev.title_en || ev.title, description: ev.subtitle };
  } catch {
    return { title: "Event" };
  }
}

function formatDate(iso) {
  if (!iso) return "TBA";
  const d = new Date(iso);
  return d.toLocaleString("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

export default async function EventDetailPage({ params }) {
  let ev;
  try {
    ev = await api.event(params.slug);
  } catch (e) {
    if (e.status === 404) notFound();
    throw e;
  }

  return (
    <>
      <PageHero
        title={ev.title_en || ev.title}
        kicker={ev.event_type || "Event"}
        subtitle={ev.subtitle}
        breadcrumb={[
          { label: "Events", href: "/events" },
          { label: ev.title_en || ev.title },
        ]}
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
              {ev.cover_image_path && (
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
                    src={ev.cover_image_path}
                    alt={ev.title_en || ev.title}
                    fill
                    sizes="(max-width: 1024px) 100vw, 65vw"
                    style={{ objectFit: "cover" }}
                    priority
                  />
                </div>
              )}

              {ev.description_en && (
                <ContentArticle markdown={ev.description_en} maxWidth="100%" />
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
                    STARTS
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
                    <span>{formatDate(ev.start_at)}</span>
                  </div>
                </div>

                {ev.end_at && (
                  <div>
                    <div
                      style={{
                        fontSize: 12,
                        color: "var(--psf-ink-500)",
                        marginBottom: 4,
                      }}
                    >
                      ENDS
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
                      <Icon name="clock" size={16} color="#047857" />
                      <span>{formatDate(ev.end_at)}</span>
                    </div>
                  </div>
                )}

                {ev.venue && (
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
                        {ev.venue}
                        {ev.address && (
                          <>
                            <br />
                            <small style={{ color: "var(--psf-ink-500)" }}>
                              {ev.address}
                            </small>
                          </>
                        )}
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {ev.registration_url && (
                <div
                  style={{
                    marginTop: "var(--s-5)",
                    paddingTop: "var(--s-4)",
                    borderTop: "1px solid var(--psf-ink-100)",
                  }}
                >
                  <Button
                    href={ev.registration_url}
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
            </aside>
          </div>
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
