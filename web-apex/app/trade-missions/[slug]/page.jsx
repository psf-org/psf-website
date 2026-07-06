import { notFound } from "next/navigation";
import Image from "next/image";
import { api } from "@/lib/api";
import PageHero from "@/components/common/PageHero";
import Section from "@/components/common/Section";
import Container from "@/components/common/Container";
import Eyebrow from "@/components/common/Eyebrow";
import ContentArticle from "@/components/common/ContentArticle";
import Icon from "@/components/common/Icon";
import TradeMissionRegisterForm from "@/components/trade-missions/TradeMissionRegisterForm";

export async function generateMetadata({ params }) {
  try {
    const m = await api.tradeMission(params.slug);
    return { title: m.title_en, description: m.summary_en };
  } catch {
    return { title: "Trade Mission" };
  }
}

function formatDate(d) {
  return new Date(d).toLocaleDateString("en-US", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export default async function TradeMissionDetail({ params }) {
  let m;
  try {
    m = await api.tradeMission(params.slug);
  } catch (e) {
    if (e.status === 404) notFound();
    throw e;
  }

  return (
    <>
      <PageHero
        title={m.title_en}
        kicker={`${m.country_flag_emoji || "🌍"}  ${m.destination_country}${m.destination_city ? ` · ${m.destination_city}` : ""}`}
        subtitle={m.summary_en}
        breadcrumb={[
          { label: "Trade Missions", href: "/trade-missions" },
          { label: m.title_en },
        ]}
      />

      <Section padding="default">
        <Container>
          <div
            style={{
              display: "grid",
              gap: "var(--s-7)",
              gridTemplateColumns: "minmax(0, 1fr) 360px",
            }}
            className="tm-detail-grid"
          >
            <div>
              {m.cover_image_path && (
                <div
                  style={{
                    position: "relative",
                    aspectRatio: "16/9",
                    borderRadius: "var(--radius-lg)",
                    overflow: "hidden",
                    marginBottom: "var(--s-6)",
                  }}
                >
                  <Image
                    src={m.cover_image_path}
                    alt={m.title_en}
                    fill
                    sizes="(max-width: 1024px) 100vw, 60vw"
                    style={{ objectFit: "cover" }}
                    priority
                  />
                </div>
              )}

              {m.content_en && (
                <ContentArticle markdown={m.content_en} maxWidth="100%" />
              )}

              {m.target_industries.length > 0 && (
                <div style={{ marginTop: "var(--s-6)" }}>
                  <h3 style={{ marginBottom: "var(--s-3)" }}>
                    Target industries
                  </h3>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                    {m.target_industries.map((i) => (
                      <span
                        key={i}
                        style={{
                          background: "var(--psf-green-50)",
                          color: "var(--psf-green-800)",
                          padding: "8px 16px",
                          borderRadius: "var(--radius-full)",
                          fontWeight: 600,
                          fontSize: 13,
                        }}
                      >
                        {i}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <aside style={{ alignSelf: "start", position: "sticky", top: 100 }}>
              {/* Info card */}
              <div
                style={{
                  background: "white",
                  border: "1px solid var(--psf-ink-100)",
                  borderRadius: "var(--radius-lg)",
                  padding: "var(--s-5)",
                  marginBottom: "var(--s-4)",
                }}
              >
                <Eyebrow>Mission Details</Eyebrow>
                <div
                  style={{
                    marginTop: "var(--s-4)",
                    display: "flex",
                    flexDirection: "column",
                    gap: "var(--s-3)",
                  }}
                >
                  <InfoRow icon="calendar" label="DEPARTURE">
                    {formatDate(m.departure_date)}
                  </InfoRow>
                  <InfoRow icon="calendar" label="RETURN">
                    {formatDate(m.return_date)}
                  </InfoRow>
                  {m.registration_deadline && (
                    <InfoRow icon="clock" label="REGISTER BY" highlight>
                      {formatDate(m.registration_deadline)}
                    </InfoRow>
                  )}
                  {m.max_participants && (
                    <InfoRow icon="users" label="PARTICIPANTS">
                      {m.current_participants} / {m.max_participants}
                    </InfoRow>
                  )}
                  {m.lead_organizer_name_cached && (
                    <InfoRow icon="user" label="LEAD ORGANIZER">
                      {m.lead_organizer_name_cached}
                    </InfoRow>
                  )}
                  <InfoRow icon="info" label="STATUS">
                    <span
                      style={{
                        textTransform: "uppercase",
                        fontSize: 11,
                        fontWeight: 700,
                        padding: "3px 10px",
                        borderRadius: "var(--radius-full)",
                        background:
                          m.status === "open"
                            ? "var(--psf-green-100)"
                            : "var(--psf-ink-100)",
                        color:
                          m.status === "open"
                            ? "var(--psf-green-800)"
                            : "var(--psf-ink-700)",
                      }}
                    >
                      {m.status}
                    </span>
                  </InfoRow>
                </div>
              </div>

              {/* Registration */}
              {m.status === "open" && (
                <TradeMissionRegisterForm
                  slug={params.slug}
                  missionTitle={m.title_en}
                  registrationUrl={m.registration_url}
                />
              )}
            </aside>
          </div>

          <style>{`
            @media (max-width: 1024px) {
              .tm-detail-grid { grid-template-columns: 1fr !important; }
            }
          `}</style>
        </Container>
      </Section>
    </>
  );
}

function InfoRow({ icon, label, children, highlight }) {
  return (
    <div>
      <div
        style={{
          fontSize: 11,
          fontWeight: 700,
          letterSpacing: "0.08em",
          color: "var(--psf-ink-500)",
          marginBottom: 4,
        }}
      >
        {label}
      </div>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 8,
          fontSize: 14,
          color: highlight ? "var(--psf-orange-700)" : "var(--psf-ink-900)",
          fontWeight: highlight ? 600 : 400,
        }}
      >
        <Icon name={icon} size={16} color={highlight ? "#c2410c" : "#047857"} />
        <span>{children}</span>
      </div>
    </div>
  );
}
