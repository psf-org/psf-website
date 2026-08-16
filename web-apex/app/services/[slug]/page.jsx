import { notFound } from "next/navigation";
import PageHero from "@/components/common/PageHero";
import Section from "@/components/common/Section";
import ContentArticle from "@/components/common/ContentArticle";
import { SERVICES } from "@/config/services-content";

export async function generateStaticParams() {
  return Object.keys(SERVICES).map((slug) => ({ slug }));
}

export async function generateMetadata({ params }) {
  const s = SERVICES[params.slug];
  if (!s) return { title: "Service" };
  return { title: s.title, description: s.subtitle };
}

export default function ServiceDetailPage({ params }) {
  const s = SERVICES[params.slug];
  if (!s) notFound();

  return (
    <>
      <PageHero
        title={s.title}
        kicker={s.kicker}
        subtitle={s.subtitle}
        breadcrumb={[
          { label: "Services", href: "/services" },
          { label: s.title },
        ]}
      />

      <Section padding="default">
        <ContentArticle markdown={s.markdown} />
      </Section>
    </>
  );
}
