import { notFound } from "next/navigation";
import PageHero from "@/components/common/PageHero";
import Section from "@/components/common/Section";
import Container from "@/components/common/Container";
import ContentArticle from "@/components/common/ContentArticle";
import Button from "@/components/common/Button";
import Icon from "@/components/common/Icon";
import { SITE } from "@/config/site";
import { MEMBERSHIP_CATEGORIES } from "@/config/membership";

export async function generateStaticParams() {
  return Object.keys(MEMBERSHIP_CATEGORIES).map((slug) => ({ slug }));
}

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const m = MEMBERSHIP_CATEGORIES[slug];
  if (!m) return { title: "Membership" };
  return { title: m.title, description: m.subtitle };
}

export default async function MembershipCategoryPage({ params }) {
  const { slug } = await params;
  const m = MEMBERSHIP_CATEGORIES[slug];
  if (!m) notFound();

  return (
    <>
      <PageHero
        title={m.title}
        kicker={m.kicker}
        subtitle={m.subtitle}
        breadcrumb={[
          { label: "Membership", href: "/membership" },
          { label: m.title },
        ]}
      />

      <Section padding="default">
        <ContentArticle markdown={m.markdown} />
      </Section>

      <Section variant="tinted" padding="default">
        <Container>
          <div
            style={{
              maxWidth: 720,
              margin: "0 auto",
              textAlign: "center",
              background: "white",
              padding: "var(--s-6)",
              borderRadius: "var(--radius-xl)",
              border: `2px solid ${m.accent}40`,
            }}
          >
            <h3 style={{ color: m.accent, marginBottom: "var(--s-3)" }}>
              Ready to join {m.title}?
            </h3>
            <p
              style={{
                color: "var(--psf-ink-700)",
                marginBottom: "var(--s-4)",
              }}
            >
              Apply through the Members Portal — straightforward online process,
              typically 5–7 business days for review.
            </p>
            <div
              style={{
                display: "flex",
                gap: "var(--s-3)",
                justifyContent: "center",
                flexWrap: "wrap",
              }}
            >
              <Button
                href={SITE.membersUrl}
                external
                variant="orange"
                size="lg"
                iconRight={<Icon name="arrowUpRight" size={18} />}
              >
                Apply now
              </Button>
              <Button href="/contact" variant="outline" size="lg">
                Talk to us first
              </Button>
            </div>
          </div>
        </Container>
      </Section>
    </>
  );
}
