import { notFound } from "next/navigation";
import { shareMeta } from "@/lib/seo";
import Image from "next/image";
import Link from "next/link";
import { api } from "@/lib/api";
import { SITE } from "@/config/site";
import CardActions from "@/components/staff/CardActions";
import "./StaffCard.css";

export const dynamic = "force-dynamic";

async function load(slug) {
  try {
    return await api.staffCard(slug);
  } catch (e) {
    if (e.status === 404) notFound();
    throw e;
  }
}

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const c = await api.staffCard(slug).catch(() => null);
  return c
    ? shareMeta({ title: `${c.full_name}, ${c.headline || c.position || "PSF"}`, description: c.about || `Contact ${c.full_name} at the Private Sector Federation.`, image: c.photo, path: `/staff/${slug}` })
    : { title: "Staff card" };
}

const initials = (n = "") => n.split(/\s+/).slice(0, 2).map((p) => p[0]).join("").toUpperCase();

export default async function StaffCardPage({ params }) {
  const { slug } = await params;
  const c = await load(slug);
  const url = `${(SITE.url || "https://psf.org.rw").replace(/\/$/, "")}/staff/${c.slug}`;
  return (
    <div className="scard-page">
      <article className={`scard scard--${c.theme}`}>
        <header className="scard__head">
          <Image src="/logo/logo-icon.png" alt="" width={34} height={34} className="scard__logo" />
          <span>Private Sector Federation</span>
        </header>
        <div className="scard__body">
          <span className="scard__photo">{c.photo ? <Image src={c.photo} alt={c.full_name} width={112} height={112} /> : initials(c.full_name)}</span>
          <h1>{c.full_name}</h1>
          <p className="scard__title">{c.headline || c.position}</p>
          {c.department && <p className="scard__dept">{c.department}</p>}
          {c.about && <p className="scard__about">{c.about}</p>}
          <ul className="scard__links">
            {c.phone && <li><a href={`tel:${c.phone}`}>{c.phone}</a></li>}
            {c.email && <li><a href={`mailto:${c.email}`}>{c.email}</a></li>}
            {c.linkedin_url && <li><a href={c.linkedin_url} target="_blank" rel="noopener noreferrer">LinkedIn</a></li>}
            {c.x_handle && <li><a href={`https://x.com/${c.x_handle}`} target="_blank" rel="noopener noreferrer">@{c.x_handle}</a></li>}
            {c.website_url && <li><a href={c.website_url} target="_blank" rel="noopener noreferrer">{c.website_url.replace(/^https?:\/\//, "")}</a></li>}
          </ul>
        </div>
      </article>
      <CardActions card={c} url={url} />
      <p className="scard__foot">Official staff card of the <Link href="/">Private Sector Federation</Link>, KK 34 Ave, Gikondo, Kigali.</p>
    </div>
  );
}
