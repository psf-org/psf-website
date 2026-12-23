import Link from "next/link";
import PageHero from "@/components/common/PageHero";
import Section from "@/components/common/Section";
import Container from "@/components/common/Container";
import Icon from "@/components/common/Icon";
import { SERVICES } from "@/config/services-content";
import { SERVICES_FR } from "@/config/services-content-fr";
import L from "@/components/common/L";

export const metadata = {
  title: "Services",
  description:
    "PSF services — Advocacy, Trainings, Health Scheme, B2B Matchmaking, and Business Advisory.",
};

export default function ServicesIndex() {
  return (
    <>
      <PageHero
        title="Services"
        kicker="What we do"
        subtitle={<L en="PSF supports members through advocacy, capacity building, healthcare access, business connections, and strategic advisory." fr="La PSF accompagne ses membres par le plaidoyer, le renforcement des capacités, l'accès aux soins, les mises en relation et le conseil stratégique." />}
        breadcrumb={[{ label: "Services" }]}
      />

      <Section padding="default">
        <Container>
          <div
            style={{
              display: "grid",
              gap: "var(--s-5)",
              gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))",
            }}
          >
            {Object.entries(SERVICES).map(([slug, s]) => (
              <Link
                key={slug}
                href={`/services/${slug}`}
                style={{
                  background: "white",
                  border: "1px solid var(--psf-ink-100)",
                  borderRadius: "var(--radius-lg)",
                  padding: "var(--s-5)",
                  color: "inherit",
                  display: "flex",
                  flexDirection: "column",
                  transition: "transform 0.18s, border-color 0.18s",
                }}
              >
                <div
                  style={{
                    width: 56,
                    height: 56,
                    background: s.accent + "20",
                    borderRadius: "var(--radius)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    marginBottom: "var(--s-3)",
                  }}
                >
                  <Icon name={s.icon} size={26} color={s.accent} />
                </div>
                <h3 style={{ margin: "8px 0", color: "var(--psf-ink-900)" }}>
                  <L en={s.title} fr={SERVICES_FR[slug]?.title} />
                </h3>
                <p
                  style={{
                    fontSize: 14,
                    color: "var(--psf-ink-600)",
                    marginBottom: "var(--s-3)",
                    flex: 1,
                  }}
                >
                  <L en={s.subtitle} fr={SERVICES_FR[slug]?.subtitle} />
                </p>
                <div
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                    fontSize: 13,
                    fontWeight: 600,
                    color: s.accent,
                  }}
                >
                  <L en="Learn more" fr="En savoir plus" /> <Icon name="arrowRight" size={14} />
                </div>
              </Link>
            ))}
          </div>
        </Container>
      </Section>
    </>
  );
}
