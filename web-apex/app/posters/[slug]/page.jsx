import { notFound } from "next/navigation";
import { shareMeta } from "@/lib/seo";
import { api } from "@/lib/api";
import { SITE } from "@/config/site";
import PosterView from "@/components/posters/PosterView";
import "./Poster.css";

async function load(slug) {
  try {
    return await api.poster(slug);
  } catch (e) {
    if (e.status === 404) notFound();
    throw e;
  }
}

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const p = await api.poster(slug).catch(() => null);
  return p
    ? shareMeta({ title: p.title, description: [p.subtitle, p.date_text, p.venue].filter(Boolean).join(" · "), image: p.image_path, path: `/posters/${slug}` })
    : { title: "Poster" };
}

export default async function PosterPage({ params }) {
  const { slug } = await params;
  const p = await load(slug);
  return <PosterView poster={p} url={`${SITE.url.replace(/\/$/, "")}/posters/${p.slug}`} />;
}
