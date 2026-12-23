import { notFound } from "next/navigation";
import { shareMeta } from "@/lib/seo";
import PageHero from "@/components/common/PageHero";
import Section from "@/components/common/Section";
import Container from "@/components/common/Container";
import ContentArticle from "@/components/common/ContentArticle";
import Button from "@/components/common/Button";
import Icon from "@/components/common/Icon";
import { SITE } from "@/config/site";
import { MEMBERSHIP_CATEGORIES, MEMBERSHIP_FR } from "@/config/membership";
import L, { LBlock } from "@/components/common/L";
import ApplyOnline from "@/components/services/ApplyOnline";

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
  const f = MEMBERSHIP_FR[slug] || {};

  return (
    <>
      <PageHero
        title={<L en={m.title} fr={f.title} />}
        kicker={<L en={m.kicker} fr={f.kicker} />}
        subtitle={<L en={m.subtitle} fr={f.subtitle} />}
        breadcrumb={[
          { label: <L en="Membership" fr="Adhésion" />, href: "/membership" },
          { label: <L en={m.title} fr={f.title} /> },
        ]}
      />

      <Section padding="default">
        <LBlock en={<ContentArticle markdown={m.markdown} />} fr={f.markdown ? <ContentArticle markdown={f.markdown} /> : null} />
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
              <L en={`Ready to join ${m.title}?`} fr={`Prêt à rejoindre ${f.title || m.title} ?`} />
            </h3>
            <p
              style={{
                color: "var(--psf-ink-700)",
                marginBottom: "var(--s-4)",
              }}
            >
              <L en={m.fee} fr={f.fee} />. {SITE.apply.external
                ? <L en="Apply online through the Members Portal." fr="Adhérez en ligne sur le portail des membres." />
                : <L en="See the six steps to apply, or talk to the membership office first." fr="Suivez les six étapes ou parlez d'abord au service des adhésions." />}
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
                {SITE.apply.external ? <L en="Apply now" fr="Adhérer" /> : <L en="How to apply" fr="Comment adhérer" />}
              </Button>
              <Button href="/contact" variant="outline" size="lg">
                <L en="Talk to us first" fr="Nous contacter d'abord" />
              </Button>
            </div>
          </div>
          <div style={{ maxWidth: 960, margin: "var(--s-6) auto 0" }}><ApplyOnline id="apply-online" more /></div>
        </Container>
      </Section>
    </>
  );
}
