import { notFound } from "next/navigation";
import PageHero from "@/components/common/PageHero";
import Section from "@/components/common/Section";
import ContentArticle from "@/components/common/ContentArticle";
import FAQAccordion from "@/components/common/FAQAccordion";
import { ABOUT_PAGES } from "@/config/about-content";

export async function generateStaticParams() {
  return Object.keys(ABOUT_PAGES).map((slug) => ({ slug }));
}

export async function generateMetadata({ params }) {
  const p = ABOUT_PAGES[params.slug];
  if (!p) return { title: "About" };
  return { title: p.title, description: p.subtitle };
}

export default function AboutSubpage({ params }) {
  const page = ABOUT_PAGES[params.slug];
  if (!page) notFound();

  return (
    <>
      <PageHero
        title={page.title}
        kicker={page.kicker}
        subtitle={page.subtitle}
        breadcrumb={[{ label: "About", href: "/about" }, { label: page.title }]}
      />

      <Section padding="default">
        {page.accordion ? (
          <FAQAccordion items={page.accordion} />
        ) : (
          <ContentArticle markdown={page.markdown} />
        )}
      </Section>
    </>
  );
}
