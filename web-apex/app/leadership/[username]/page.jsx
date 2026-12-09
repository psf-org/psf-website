function toParagraphs(text) {
if (!text) return [];
// Split on blank lines OR single newlines; fall back to the whole text.
const byBlank = String(text)
.split(/\n\s*\n/)
.map((s) => s.trim())
.filter(Boolean);
if (byBlank.length > 1) return byBlank;
return String(text)
.split(/\n/)
.map((s) => s.trim())
.filter(Boolean);
}
import { notFound } from "next/navigation";
import Image from "next/image";
import { api } from "@/lib/api";
import Section from "@/components/common/Section";
import Container from "@/components/common/Container";
import Icon from "@/components/common/Icon";
import { resolveMediaUrl } from "@/lib/media";
import { RevealEmail, RequestEmail, Journey } from "@/components/leadership/ProfileReveal";
import "./Profile.css";
export async function generateMetadata({ params }) {
const { username } = await params;
try {
const p = await api.leader(username);
return {
title: `${p.name} — ${p.position || "PSF Leadership"}`,
description: p.bio || undefined,
};
} catch {
return { title: "Profile" };
}
}
function yearSpan(from, to) {
const y = (d) => (d ? String(d).slice(0, 4) : "?");
return y(from) === y(to) ? y(to) : `${y(from)} – ${y(to)}`;
}
function isUsable(p) {
return (
typeof p === "string" &&
p.length > 1 &&
(p.startsWith("/") || p.startsWith("http"))
);
}
export default async function LeaderProfile({ params }) {
const { username } = await params;
let p;
try {
p = await api.leader(username);
} catch (e) {
if (e?.status === 404) notFound();
throw e;
}
const photo = resolveMediaUrl(p.photo);
const s = p.socials || {};
return (
<Section padding="default">
<Container>
<a href="/leadership" className="prof-back">
<Icon name="arrowLeft" size={15} /> Back to Leadership
</a>
<div className="prof">
{/* Left: photo + socials */}
<aside className="prof__aside">
<div className="prof__photo-wrap">
{isUsable(photo) ? (
<Image
src={photo}
alt={p.name}
width={320}
height={320}
className="prof__photo"
/>
) : (
<div className="prof__photo prof__photo--blank">
<Icon name="user" size={72} color="#94a3b8" />
</div>
)}
</div>
<div className="prof__socials">
{s.linkedin && (
<a
href={s.linkedin}
target="_blank"
rel="noopener noreferrer"
className="prof__social"
>
<Icon name="linkedin" size={18} /> LinkedIn
</a>
)}
{s.twitter && (
<a
href={s.twitter}
target="_blank"
rel="noopener noreferrer"
className="prof__social"
>
<Icon name="twitter" size={18} /> Twitter / X
</a>
)}
{p.contact_email ? (
<RevealEmail label="Contact the PSF Secretariat" encoded={Buffer.from(String(p.contact_email).split("").reverse().join("")).toString("base64")} />
) : s.office_email ? (
<RevealEmail encoded={Buffer.from(String(s.office_email).split("").reverse().join("")).toString("base64")} />
) : null}
{!p.contact_email && !s.office_email && p.allow_email_request && <RequestEmail username={p.username} name={p.name} />}
</div>
</aside>
{/* Right: name, position, bio, timeline */}
<div className="prof__body">
<h1 className="prof__name">{p.name}</h1>
<p className="prof__position">
{p.title || p.position}
{p.is_acting && <span className="prof__acting">Acting</span>}
{p.former && <span className="prof__acting prof__former">No longer at PSF</span>}
</p>
{p.former && (p.former_roles || []).length > 0 && (
<ul className="prof__former-roles">
{p.former_roles.map((r, i) => (
<li key={i}>{r.title} <span>{yearSpan(r.from, r.to)}</span></li>
))}
</ul>
)}
{p.department && <p className="prof__dept">{p.department}</p>}
{p.bio && (
<div className="prof__bio">
<h2 className="prof__h2">About</h2>
{toParagraphs(p.bio).map((para, i) => (
<p key={i}>{para}</p>
))}
</div>
)}
<Journey items={p.timeline || []} />
</div>
</div>
</Container>
</Section>
);
}
