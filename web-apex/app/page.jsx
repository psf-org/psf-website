import { api } from "@/lib/api";
import Hero from "@/components/home/Hero";
import ImpactStats from "@/components/home/ImpactStats";
import OurClusters from "@/components/home/OurClusters";
import ServicesStrip from "@/components/home/ServicesStrip";
import LatestNews from "@/components/home/LatestNews";
import UpcomingEvents from "@/components/home/UpcomingEvents";
import PartnersMarquee from "@/components/home/PartnersMarquee";
import Testimonials from "@/components/home/Testimonials";
import CTABanner from "@/components/home/CTABanner";

export const metadata = {
  title: "Home",
  description:
    "Rwanda's apex private-sector body. 5 sectoral clusters, 3,500+ member organizations.",
};

const empty = (arr = []) => ({ items: arr });

async function fetchHomepageData() {
  const safe = (p) => p.then((r) => r ?? empty()).catch(() => empty());
  const [banners, stats, clusters, posts, events, partners, testimonials] =
    await Promise.all([
      safe(api.banners("homepage_hero")),
      api.statsOverview().catch(() => null),
      safe(api.clusters()),
      safe(api.posts({ category: "press-release", limit: 3 })),
      safe(api.events({ status: "upcoming", limit: 6 })),
      safe(api.partners("homepage")),
      safe(api.testimonials(10)),
    ]);
  return { banners, stats, clusters, posts, events, partners, testimonials };
}

export default async function HomePage() {
  const data = await fetchHomepageData();
  return (
    <>
      <Hero slides={data.banners.items || []} />
      <ImpactStats stats={data.stats} />
      <OurClusters clusters={data.clusters.items || []} />
      <ServicesStrip />
      <LatestNews posts={data.posts.items || []} />
      <UpcomingEvents events={data.events.items || []} />
      <PartnersMarquee partners={data.partners.items || []} />
      <Testimonials items={data.testimonials.items || []} />
      <CTABanner />
    </>
  );
}
