import { notFound } from "next/navigation";
import { shareMeta } from "@/lib/seo";
import PageHero from "@/components/common/PageHero";
import Section from "@/components/common/Section";
import ContentArticle from "@/components/common/ContentArticle";
import FAQAccordion from "@/components/common/FAQAccordion";
import { ABOUT_PAGES } from "@/config/about-content";
export async function generateStaticParams() {
return Object.keys(ABOUT_PAGES).map((slug) => ({ slug }));
}
export async function generateMetadata({ params }) {
const { slug } = await params;
const p = ABOUT_PAGES[slug];
if (!p) return { title: "About" };
return shareMeta({ title: p.title, description: p.subtitle, path: `/about/${slug}` });
}
export default async function AboutSubpage({ params }) {
const { slug } = await params;
const page = ABOUT_PAGES[slug];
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
