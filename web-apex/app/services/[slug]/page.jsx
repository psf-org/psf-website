import { notFound } from "next/navigation";
import { shareMeta } from "@/lib/seo";
import PageHero from "@/components/common/PageHero";
import Section from "@/components/common/Section";
import ContentArticle from "@/components/common/ContentArticle";
import { SERVICES } from "@/config/services-content";
import Container from "@/components/common/Container";
import ApplyOnline from "@/components/services/ApplyOnline";
import L, { LBlock } from "@/components/common/L";
import { SERVICES_FR } from "@/config/services-content-fr";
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
const f = SERVICES_FR[slug] || {};
return (
<>
<PageHero
title={<L en={s.title} fr={f.title} />}
kicker={s.kicker}
subtitle={<L en={s.subtitle} fr={f.subtitle} />}
breadcrumb={[
{ label: "Services", href: "/services" },
{ label: <L en={s.title} fr={f.title} /> },
]}
/>
{(s.applyOnline || []).length > 0 && (
<Section padding="tight">
<Container>
<ApplyOnline service={slug} />
</Container>
</Section>
)}
<Section padding="default">
<LBlock en={<ContentArticle markdown={s.markdown} />} fr={f.markdown ? <ContentArticle markdown={f.markdown} /> : null} />
</Section>
</>
);
}
