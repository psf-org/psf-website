import Link from "next/link";
import { api } from "@/lib/api";
import PageHero from "@/components/common/PageHero";
import Section from "@/components/common/Section";
import { QuoteCard, StoryCard } from "@/components/stories/Stories";

export const metadata = {
  title: "Success stories",
  description: "How Rwandan businesses grew with PSF: success stories and testimonials from members.",
};

const CLUSTERS = [["", "All"], ["AGRI", "Agriculture & Livestock"], ["TRADE", "Trade"], ["INDUSTRY", "Industry"], ["SERVICE", "Service"], ["SPECIALIZED", "Specialized"]];

export default async function StoriesPage({ searchParams }) {
  const { cluster = "" } = await searchParams;
  const data = await api.stories(60, 40).catch(() => ({ stories: [], testimonials: [] }));
  const stories = (data.stories || []).filter((s) => !cluster || s.cluster_code === cluster);
  const quotes = data.testimonials || [];
  return (
    <>
      <PageHero kicker="Success stories" title="Growing with PSF" subtitle="Real businesses, real results. Stories from members across Rwanda's five sectoral clusters, and what members say about working with PSF."
        breadcrumb={[{ label: "Success stories" }]} />
      <Section padding="default">
        <nav className="chip-row" aria-label="Filter by cluster">
          {CLUSTERS.map(([code, label]) => (
            <Link key={code || "all"} href={code ? `/stories?cluster=${code}` : "/stories"} aria-current={cluster === code ? "true" : undefined}>{label}</Link>
          ))}
        </nav>
        {stories.length ? (
          <div className="stories-grid">{stories.map((s, i) => <StoryCard key={s.story_id} s={s} large={i === 0 && !cluster} />)}</div>
        ) : (
          <p style={{ color: "var(--psf-ink-500)" }}>No published stories{cluster ? " in this cluster" : ""} yet.</p>
        )}
      </Section>
      {quotes.length > 0 && (
        <Section variant="tinted" padding="default">
          <div className="stories-head">
            <div><h2>What members say</h2><p>Testimonials shared with PSF and approved for publication.</p></div>
            <Link href="/feedback" className="btn btn--primary">Share your experience</Link>
          </div>
          <div className="quotes">{quotes.map((t) => <QuoteCard key={t.testimonial_id} t={t} />)}</div>
        </Section>
      )}
    </>
  );
}
