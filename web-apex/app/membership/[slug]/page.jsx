import { notFound } from "next/navigation";
import { shareMeta } from "@/lib/seo";
import PageHero from "@/components/common/PageHero";
import Section from "@/components/common/Section";
import Container from "@/components/common/Container";
import ContentArticle from "@/components/common/ContentArticle";
import Button from "@/components/common/Button";
import Icon from "@/components/common/Icon";
import { SITE } from "@/config/site";
import { MEMBERSHIP_CATEGORIES } from "@/config/membership";

// Only published categories exist; any other slug is a real 404.
export const dynamicParams = false;

export async function generateStaticParams() {
  return Object.entries(MEMBERSHIP_CATEGORIES).filter(([, m]) => m.published).map(([slug]) => ({ slug }));
}

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const m = MEMBERSHIP_CATEGORIES[slug];
  if (!m || !m.published) return { title: "Membership" };
  return shareMeta({ title: m.title, description: m.subtitle, path: `/membership/${slug}` });
}

export default async function MembershipCategoryPage({ params }) {
  const { slug } = await params;
  const m = MEMBERSHIP_CATEGORIES[slug];
  if (!m || !m.published) notFound();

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
              {m.fee}. {SITE.apply.external ? "Apply online through the Members Portal." : "See the six steps to apply, or talk to the membership office first."}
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
                href={SITE.apply.href}
                external={SITE.apply.external}
                variant="orange"
                size="lg"
                iconRight={SITE.apply.external ? <Icon name="arrowUpRight" size={18} /> : undefined}
              >
                {SITE.apply.external ? "Apply now" : "How to apply"}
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
