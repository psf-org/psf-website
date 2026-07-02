import Link from "next/link";
import PageHero from "@/components/common/PageHero";
import Section from "@/components/common/Section";
import Container from "@/components/common/Container";
import Eyebrow from "@/components/common/Eyebrow";
import Button from "@/components/common/Button";
import Icon from "@/components/common/Icon";
import { SITE } from "@/config/site";
import { MEMBERSHIP_CATEGORIES } from "@/config/membership";

export const metadata = {
  title: "Membership",
  description:
    "Join PSF — four membership categories serving every kind of Rwandan business.",
};

export default function MembershipIndex() {
  return (
    <>
      <PageHero
        title="Membership"
        kicker="Join PSF"
        subtitle="Four membership categories — from emerging entrepreneurs to Rwanda's largest enterprises. Find the tier that fits your business."
        breadcrumb={[{ label: "Membership" }]}
      />

      <Section padding="default">
        <Container>
          <div
            style={{
              display: "grid",
              gap: "var(--s-5)",
              gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
              marginBottom: "var(--s-7)",
            }}
          >
            {Object.entries(MEMBERSHIP_CATEGORIES).map(([slug, m]) => (
              <Link
                key={slug}
                href={`/membership/${slug}`}
                style={{
                  background: "white",
                  border: "1px solid var(--psf-ink-100)",
                  borderTop: `4px solid ${m.accent}`,
                  borderRadius: "var(--radius-lg)",
                  padding: "var(--s-5)",
                  color: "inherit",
                  transition: "transform 0.18s, box-shadow 0.18s",
                  display: "flex",
                  flexDirection: "column",
                }}
              >
                <div
                  style={{
                    width: 56,
                    height: 56,
                    background: m.accent + "20",
                    borderRadius: "var(--radius)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    marginBottom: "var(--s-3)",
                  }}
                >
                  <Icon name={m.icon} size={28} color={m.accent} />
                </div>
                <Eyebrow color={m.accent}>{m.kicker}</Eyebrow>
                <h3 style={{ margin: "8px 0", color: "var(--psf-ink-900)" }}>
                  {m.title}
                </h3>
                <p
                  style={{
                    fontSize: 14,
                    color: "var(--psf-ink-600)",
                    marginBottom: "var(--s-3)",
                    flex: 1,
                  }}
                >
                  {m.forWho}
                </p>
                <div
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                    fontSize: 13,
                    fontWeight: 600,
                    color: m.accent,
                  }}
                >
                  Learn more <Icon name="arrowRight" size={14} />
                </div>
              </Link>
            ))}
          </div>

          <div
            style={{
              background: "var(--psf-green-50)",
              borderRadius: "var(--radius-xl)",
              padding: "var(--s-7)",
              textAlign: "center",
              maxWidth: 760,
              margin: "0 auto",
            }}
          >
            <h2>Ready to apply?</h2>
            <p
              style={{
                color: "var(--psf-ink-700)",
                margin: "var(--s-3) 0 var(--s-5)",
              }}
            >
              Submit your membership application through the PSF Members Portal
              — typically processed within 5–7 business days.
            </p>
            <Button
              href={SITE.membersUrl}
              external
              variant="orange"
              size="lg"
              iconRight={<Icon name="arrowUpRight" size={18} />}
            >
              Apply for membership
            </Button>
          </div>
        </Container>
      </Section>
    </>
  );
}
