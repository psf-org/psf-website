import { notFound } from "next/navigation";
import { shareMeta } from "@/lib/seo";
import { api } from "@/lib/api";
import MissionDetail from "@/components/trade-missions/MissionDetail";

async function load(slug) {
  try {
    return await api.tradeMission(slug);
  } catch (e) {
    if (e.status === 404) notFound();
    throw e;
  }
}

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const m = await api.tradeMission(slug).catch(() => null);
  return m
    ? shareMeta({ title: m.title_en, description: m.summary_en, image: m.cover_image_path, path: `/trade-missions/${slug}`, type: "article" })
    : { title: "Trade Mission" };
}

export default async function TradeMissionPage({ params }) {
  const { slug } = await params;
  return <MissionDetail m={await load(slug)} />;
}
