import Link from "next/link";
import Image from "next/image";
import { api } from "@/lib/api";
import PageHero from "@/components/common/PageHero";
import Section from "@/components/common/Section";
import Container from "@/components/common/Container";
import Eyebrow from "@/components/common/Eyebrow";
import Icon from "@/components/common/Icon";

export const metadata = {
  title: "Trade Missions",
  description:
    "PSF-organized trade missions and outbound business delegations.",
};

function formatRange(d1, d2) {
  const a = new Date(d1),
    b = new Date(d2);
  const opts = { day: "numeric", month: "short", year: "numeric" };
  return `${a.toLocaleDateString("en-US", opts)} — ${b.toLocaleDateString("en-US", opts)}`;
}

export default async function TradeMissionsList() {
  const items = await api.tradeMissions().catch(() => []);

  return (
    <>
      <PageHero
        title="Trade Missions"
        kicker="Outbound Business Delegations"
        subtitle="PSF organizes trade missions to target markets — connecting Rwandan businesses with buyers, partners, and investors abroad."
        breadcrumb={[{ label: "Trade Missions" }]}
      />

      <Section padding="default">
        <Container>
          {items.length === 0 ? (
            <div
              style={{
                padding: "var(--s-7)",
                textAlign: "center",
                color: "var(--psf-ink-500)",
              }}
            >
              No trade missions listed at the moment. Check back soon.
            </div>
          ) : (
            <div
              style={{
                display: "grid",
                gap: "var(--s-5)",
                gridTemplateColumns: "repeat(auto-fit, minmax(360px, 1fr))",
              }}
            >
              {items.map((m) => (
                <Link
                  key={m.mission_code}
                  href={`/trade-missions/${m.slug}`}
                  style={{
                    background: "white",
                    border: "1px solid var(--psf-ink-100)",
                    borderRadius: "var(--radius-lg)",
                    overflow: "hidden",
                    color: "inherit",
                    display: "flex",
                    flexDirection: "column",
                    transition: "transform 0.18s, box-shadow 0.18s",
                  }}
                >
                  <div
                    style={{
                      position: "relative",
                      aspectRatio: "16/9",
                      background: "var(--psf-ink-100)",
                    }}
                  >
                    {m.cover_image_path ? (
                      <Image
                        src={m.cover_image_path}
                        alt={m.title_en}
                        fill
                        sizes="(max-width: 768px) 100vw, 33vw"
                        style={{ objectFit: "cover" }}
                      />
                    ) : (
                      <div
                        style={{
                          position: "absolute",
                          inset: 0,
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          fontSize: 72,
                        }}
                      >
                        {m.country_flag_emoji || "🌍"}
                      </div>
                    )}
                    {m.is_featured && (
                      <span
                        style={{
                          position: "absolute",
                          top: 12,
                          left: 12,
                          background: "var(--psf-orange)",
                          color: "white",
                          padding: "4px 10px",
                          borderRadius: "var(--radius-full)",
                          fontSize: 11,
                          fontWeight: 700,
                          letterSpacing: "0.05em",
                        }}
                      >
                        FEATURED
                      </span>
                    )}
                    <span
                      style={{
                        position: "absolute",
                        top: 12,
                        right: 12,
                        background: "rgba(15,23,42,0.7)",
                        color: "white",
                        padding: "4px 10px",
                        borderRadius: "var(--radius-full)",
                        fontSize: 11,
                        fontWeight: 600,
                        textTransform: "uppercase",
                      }}
                    >
                      {m.status}
                    </span>
                  </div>

                  <div
                    style={{
                      padding: "var(--s-5)",
                      display: "flex",
                      flexDirection: "column",
                      flex: 1,
                    }}
                  >
                    <Eyebrow>
                      {m.destination_country}
                      {m.destination_city ? ` · ${m.destination_city}` : ""}
                    </Eyebrow>
                    <h3
                      style={{
                        margin: "8px 0 var(--s-3)",
                        color: "var(--psf-ink-900)",
                      }}
                    >
                      {m.title_en}
                    </h3>
                    <div
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 6,
                        fontSize: 13,
                        color: "var(--psf-ink-600)",
                        marginBottom: "var(--s-3)",
                      }}
                    >
                      <Icon name="calendar" size={14} />
                      <span>
                        {formatRange(m.departure_date, m.return_date)}
                      </span>
                    </div>
                    {m.summary_en && (
                      <p
                        style={{
                          fontSize: 14,
                          color: "var(--psf-ink-600)",
                          lineHeight: 1.5,
                          flex: 1,
                          marginBottom: "var(--s-3)",
                          display: "-webkit-box",
                          WebkitLineClamp: 2,
                          WebkitBoxOrient: "vertical",
                          overflow: "hidden",
                        }}
                      >
                        {m.summary_en}
                      </p>
                    )}
                    {m.target_industries.length > 0 && (
                      <div
                        style={{
                          display: "flex",
                          flexWrap: "wrap",
                          gap: 4,
                          marginBottom: "var(--s-3)",
                        }}
                      >
                        {m.target_industries.slice(0, 4).map((ind) => (
                          <span
                            key={ind}
                            style={{
                              fontSize: 11,
                              fontWeight: 600,
                              background: "var(--psf-green-50)",
                              color: "var(--psf-green-700)",
                              padding: "3px 10px",
                              borderRadius: "var(--radius-full)",
                            }}
                          >
                            {ind}
                          </span>
                        ))}
                      </div>
                    )}
                    <span
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 6,
                        fontSize: 13,
                        fontWeight: 600,
                        color: "var(--psf-green-700)",
                      }}
                    >
                      View details <Icon name="arrowRight" size={14} />
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </Container>
      </Section>
    </>
  );
}
