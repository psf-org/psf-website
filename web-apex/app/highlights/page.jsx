import { api } from "@/lib/api";
import PageHero from "@/components/common/PageHero";
import Section from "@/components/common/Section";
import L from "@/components/common/L";
import HighlightsWall from "@/components/highlights/HighlightsWall";

export const metadata = {
  title: "Highlights",
  description: "PSF in motion: reels from the expos and forums, trending challenges and posts from PSF on Instagram, TikTok, X and YouTube.",
};
export const revalidate = 120;

export default async function HighlightsPage() {
  const [hl, socials] = await Promise.all([
    api.highlights({ limit: 48 }).catch(() => ({ items: [], total: 0 })),
    api.socials().catch(() => ({})),
  ]);
  return (
    <>
      <PageHero
        title={<L en="Highlights" fr="Temps forts" />}
        kicker={<L en="PSF in motion" fr="La PSF en mouvement" />}
        subtitle={<L en="Reels from the expos and forums, trending challenges and the latest from PSF on social media." fr="Les reels des expos et des forums, les défis du moment et les dernières publications de la PSF sur les réseaux." />}
        breadcrumb={[{ label: <L en="Highlights" fr="Temps forts" /> }]}
      />
      <Section padding="tight">
        <HighlightsWall items={hl.items || []} total={hl.total || 0} socials={socials || {}} />
      </Section>
    </>
  );
}
