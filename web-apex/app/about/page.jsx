import Link from "next/link";
import PageHero from "@/components/common/PageHero";
import Section from "@/components/common/Section";
import Container from "@/components/common/Container";
import Eyebrow from "@/components/common/Eyebrow";
import Button from "@/components/common/Button";
import Icon from "@/components/common/Icon";

export const metadata = {
  title: "About PSF",
  description:
    "Rwanda's apex private-sector body since 1999. 5 sectoral clusters, 3,500+ members.",
};

const SUBPAGES = [
  {
    href: "/about/background",
    label: "Background",
    blurb: "How PSF was founded and evolved over 25+ years.",
  },
  {
    href: "/about/psf-25",
    label: "PSF @ 25",
    blurb: "25-year milestones and achievements.",
  },
  {
    href: "/about/strategies",
    label: "Strategies",
    blurb: "Our 2024–2029 strategic plan.",
  },
  {
    href: "/about/mission-values",
    label: "Mission & Values",
    blurb: "What guides everything we do.",
  },
  {
    href: "/about/business-in-rwanda",
    label: "Business in Rwanda",
    blurb: "Why Rwanda is an attractive market.",
  },
  {
    href: "/about/subsidiary-sites",
    label: "Subsidiary Sites",
    blurb: "PSF's specialized digital platforms.",
  },
  { href: "/about/faq", label: "FAQ", blurb: "Answers to common questions." },
];

export default function AboutIndex() {
  return (
    <>
      <PageHero
        title="About PSF"
        kicker="Who we are"
        subtitle="The Private Sector Federation is Rwanda's apex business body — representing 3,500+ organizations across 5 sectoral clusters."
        breadcrumb={[{ label: "About" }]}
      />

      <Section padding="default">
        <Container>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))",
              gap: "var(--s-4)",
              maxWidth: 960,
              margin: "0 auto",
            }}
          >
            {SUBPAGES.map((p) => (
              <Link
                key={p.href}
                href={p.href}
                style={{
                  background: "white",
                  border: "1px solid var(--psf-ink-100)",
                  borderRadius: "var(--radius-lg)",
                  padding: "var(--s-5)",
                  transition: "transform 0.18s, border-color 0.18s",
                  color: "inherit",
                }}
              >
                <Eyebrow>About</Eyebrow>
                <h3 style={{ marginBottom: 8, color: "var(--psf-ink-900)" }}>
                  {p.label}
                </h3>
                <p
                  style={{
                    fontSize: 14,
                    color: "var(--psf-ink-600)",
                    marginBottom: 12,
                  }}
                >
                  {p.blurb}
                </p>
                <div
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                    fontSize: 13,
                    fontWeight: 600,
                    color: "var(--psf-green-700)",
                  }}
                >
                  Read more <Icon name="arrowRight" size={14} />
                </div>
              </Link>
            ))}
          </div>
        </Container>
      </Section>
    </>
  );
}
