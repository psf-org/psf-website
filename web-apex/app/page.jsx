import { api } from "@/lib/api";
import Hero from "@/components/home/Hero";
import ImpactStats from "@/components/home/ImpactStats";
import HomePaths from "@/components/home/HomePaths";
import OurClusters from "@/components/home/OurClusters";
import ServicesStrip from "@/components/home/ServicesStrip";
import StoriesShowcase from "@/components/home/StoriesShowcase";
import LatestNews from "@/components/home/LatestNews";
import PartnersMarquee from "@/components/home/PartnersMarquee";
import CTABanner from "@/components/home/CTABanner";
import AdBanner from "@/components/common/AdBanner";
import Section from "@/components/common/Section";
import Reels from "@/components/highlights/Reels";
import "./home.css";

export const metadata = {
  title: "Home",
  description: "The Private Sector Federation is the voice of Rwanda's private sector: 5 sectoral clusters and thousands of member businesses.",
};

const empty = { items: [] };
const safe = (p, fallback = empty) => p.then((r) => r ?? fallback).catch(() => fallback);

// GUIDE-031-Fix2: "Save the date" (upcoming events) is off the home page for now (the top bar and Events cover it);
// Highlights (reels) come in its place. Sections sit closer together (home.css).
export default async function HomePage() {
  const [banners, ads, stats, clusters, posts, partners, stories, highlights, socials] = await Promise.all([
    safe(api.banners("homepage_hero")),
    safe(api.banners("site_ad")),
    api.statsOverview().catch(() => null),
    safe(api.clusters()),
    safe(api.posts({ limit: 3 })),
    safe(api.partners("homepage")),
    safe(api.stories(3, 6), { stories: [], testimonials: [] }),
    safe(api.highlights({ limit: 9 })),
    safe(api.socials(), {}),
  ]);
  const hl = highlights.items || [];
  return (
    <div className="home">
      <Hero slides={banners.items || []} />
      <ImpactStats stats={stats} />
      <HomePaths />
      <AdBanner items={ads.items || []} />
      {(hl.length > 0 || Object.keys(socials || {}).length > 0) && (
        <Section padding="tight" id="highlights">
          <Reels items={hl} socials={socials || {}} />
        </Section>
      )}
      <OurClusters clusters={clusters.items || []} />
      <StoriesShowcase stories={stories.stories || []} testimonials={stories.testimonials?.items || stories.testimonials || []} />
      <ServicesStrip />
      <LatestNews posts={posts.items || []} />
      <PartnersMarquee partners={partners.items || []} />
      <CTABanner />
    </div>
  );
}
