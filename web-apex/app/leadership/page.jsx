import Link from "next/link";
import PageHero from "@/components/common/PageHero";
import Section from "@/components/common/Section";
import Container from "@/components/common/Container";
import Icon from "@/components/common/Icon";
import "./Leadership.css";
export const metadata = {
title: "Leadership",
description:
"Meet the PSF Board, Management, and staff who lead Rwanda's private sector body.",
};
export default function LeadershipIndex() {
const TIERS = [
{
href: "/leadership/psf-board",
label: "PSF Board",
blurb:
"Chairperson, Vice Chairs, and Cluster Chairs — the governing body setting PSF's direction.",
icon: "award",
tier: "apex",
},
{
href: "/leadership/psf-management",
label: "PSF Management",
blurb:
"The Chief Executive Officer, the Deputy CEO and the directors running PSF's day-to-day work.",
icon: "briefcase",
tier: "mid",
},
{
href: "/leadership/staff-members",
label: "Staff Members",
blurb:
"The teams of each department, the CEO's Office and the regional offices delivering PSF's services to members.",
icon: "users",
tier: "base",
},
];
return (
<>
<PageHero
title="Leadership"
kicker="Who runs PSF"
subtitle="The Board, Management, and Staff who lead Rwanda's apex private-sector body — from governance to delivery."
breadcrumb={[{ label: "Leadership" }]}
/>
<Section padding="default">
<Container>
<div className="lead-pyramid">
{TIERS.map((tItem, i) => (
<Link
key={tItem.href}
href={tItem.href}
className={`lead-tier lead-tier--${tItem.tier}`}
>
<div className="lead-tier__rank">{i + 1}</div>
<div className="lead-tier__icon">
<Icon name={tItem.icon} size={30} color="#fff" />
</div>
<div className="lead-tier__body">
<div className="lead-tier__head">
<h2 className="lead-tier__label">{tItem.label}</h2>
</div>
<p className="lead-tier__blurb">{tItem.blurb}</p>
<span className="lead-tier__cta">
View {tItem.label} <Icon name="arrowRight" size={15} />
</span>
</div>
</Link>
))}
</div>
<div className="lead-note">
<Icon name="info" size={16} color="#059669" />
<span>
PSF is governed by an elected Board, led by professional
Management, and delivered by dedicated staff across its
departments and clusters.
</span>
</div>
</Container>
</Section>
</>
);
}
