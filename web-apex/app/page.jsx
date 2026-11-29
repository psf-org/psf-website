import { api } from "@/lib/api";
import Hero from "@/components/home/Hero";
import ImpactStats from "@/components/home/ImpactStats";
import HomePaths from "@/components/home/HomePaths";
import OurClusters from "@/components/home/OurClusters";
import ServicesStrip from "@/components/home/ServicesStrip";
import StoriesShowcase from "@/components/home/StoriesShowcase";
import LatestNews from "@/components/home/LatestNews";
import UpcomingEvents from "@/components/home/UpcomingEvents";
import PartnersMarquee from "@/components/home/PartnersMarquee";
import CTABanner from "@/components/home/CTABanner";
import AdBanner from "@/components/common/AdBanner";

export const metadata = {
  title: "Home",
  description: "The Private Sector Federation is the voice of Rwanda's private sector: 5 sectoral clusters and thousands of member businesses.",
};

const empty = { items: [] };
const safe = (p, fallback = empty) => p.then((r) => r ?? fallback).catch(() => fallback);

export default async function HomePage() {
  const [banners, ads, stats, clusters, posts, events, partners, stories] = await Promise.all([
    safe(api.banners("homepage_hero")),
    safe(api.banners("site_ad")),
    api.statsOverview().catch(() => null),
    safe(api.clusters()),
    safe(api.posts({ limit: 3 })),
    safe(api.events({ status: "upcoming", limit: 6 })),
    safe(api.partners("homepage")),
    safe(api.stories(3, 6), { stories: [], testimonials: [] }),
  ]);
  return (
    <>
      <Hero slides={banners.items || []} />
      <ImpactStats stats={stats} />
      <HomePaths />
      <AdBanner items={ads.items || []} />
      <UpcomingEvents events={events.items || []} />
      <OurClusters clusters={clusters.items || []} />
      <StoriesShowcase stories={stories.stories || []} testimonials={stories.testimonials?.items || stories.testimonials || []} />
      <ServicesStrip />
      <LatestNews posts={posts.items || []} />
      <PartnersMarquee partners={partners.items || []} />
      <CTABanner />
    </>
  );
}
