import { notFound } from "next/navigation";
import { shareMeta } from "@/lib/seo";
import PageHero from "@/components/common/PageHero";
import Section from "@/components/common/Section";
import ContentArticle from "@/components/common/ContentArticle";
import { SERVICES } from "@/config/services-content";
export async function generateStaticParams() {
return Object.keys(SERVICES).map((slug) => ({ slug }));
}
export async function generateMetadata({ params }) {
const { slug } = await params;
const s = SERVICES[slug];
if (!s) return { title: "Service" };
return shareMeta({ title: s.title, description: s.subtitle, path: `/services/${slug}` });
}
export default async function ServiceDetailPage({ params }) {
const { slug } = await params;
const s = SERVICES[slug];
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
