import { notFound } from "next/navigation";
import { api } from "@/lib/api";
import PageHero from "@/components/common/PageHero";
import SeriesView from "@/components/events/SeriesView";

export const revalidate = 120;

async function load(key, page) {
  try { return await api.eventSeriesPage(key, page); } catch { return null; }
}

export async function generateMetadata({ params }) {
  const { key } = await params;
  const d = await load(key, 1);
  if (!d) return { title: "Event" };
  return { title: d.series.name, description: d.series.description_en || undefined };
}

export default async function SeriesPage({ params, searchParams }) {
  const { key } = await params;
  const sp = (await searchParams) || {};
  const page = Math.max(1, parseInt(sp.page, 10) || 1);
  const data = await load(key, page);
  if (!data) notFound();
  const s = data.series;
  const parent = s.kind === "exhibition" ? { label: "Exhibitions", href: "/events/exhibitions" }
    : s.kind === "forum" ? { label: "Business forums", href: "/events/forums" } : { label: "Events", href: "/events" };
  return (
    <>
      <PageHero
        title={s.name}
        kicker={s.short_name && s.short_name !== s.name ? s.short_name : parent.label}
        subtitle={s.description_en || undefined}
        breadcrumb={[{ label: "Events", href: "/events" }, parent, { label: s.short_name || s.name }]}
      />
      <SeriesView data={data} basePath={`/events/series/${s.series_key}`} />
    </>
  );
}
