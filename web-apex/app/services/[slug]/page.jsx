import { notFound } from "next/navigation";
import { shareMeta } from "@/lib/seo";
import PageHero from "@/components/common/PageHero";
import Section from "@/components/common/Section";
import ContentArticle from "@/components/common/ContentArticle";
import { SERVICES } from "@/config/services-content";
import Container from "@/components/common/Container";
import Icon from "@/components/common/Icon";
import "./apply.css";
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
{(s.applyOnline || []).length > 0 && (
<Section padding="tight">
<Container>
<div className="svc-apply" id="apply-online">
<div className="svc-apply__head">
<h2>Apply online</h2>
<p>Start your request now. Each link opens the official form in a new tab.</p>
</div>
<div className="svc-apply__grid">
{s.applyOnline.map((a) => (
<a key={a.href} href={a.href} target="_blank" rel="noopener noreferrer" className="svc-apply__card" style={{ "--acc": s.accent || "#059669" }}>
<span className="svc-apply__icon"><Icon name={a.icon || "file"} size={22} /></span>
<span className="svc-apply__body">
<b>{a.title}</b>
<span>{a.text}</span>
<em>{a.cta} <Icon name="arrowUpRight" size={14} /></em>
</span>
</a>
))}
</div>
</div>
</Container>
</Section>
)}
<Section padding="default">
<ContentArticle markdown={s.markdown} />
</Section>
</>
);
}
