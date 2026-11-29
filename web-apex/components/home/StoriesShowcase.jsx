import Link from "next/link";
import Section from "@/components/common/Section";
import Eyebrow from "@/components/common/Eyebrow";
import { QuoteCard, StoryCard } from "@/components/stories/Stories";

export default function StoriesShowcase({ stories = [], testimonials = [] }) {
  if (!stories.length && !testimonials.length) return null;
  const [lead, ...rest] = stories;
  return (
    <Section variant="tinted" padding="default">
      <div className="stories-head">
        <div>
          <Eyebrow>Success stories</Eyebrow>
          <h2>Businesses growing with PSF</h2>
          <p>Members who found markets, finance and partners through PSF, in their own words.</p>
        </div>
        <Link href="/stories" className="btn btn--secondary">All stories and testimonials →</Link>
      </div>
      {lead && (
        <div className="stories-feature">
          <StoryCard s={lead} large />
          <div className="stories-feature__side">
            {rest.slice(0, 2).map((s) => <StoryCard key={s.story_id} s={s} />)}
            {rest.length < 2 && testimonials.slice(0, 2 - rest.length).map((t) => <QuoteCard key={t.testimonial_id} t={t} />)}
          </div>
        </div>
      )}
      {!lead && <div className="quotes">{testimonials.slice(0, 6).map((t) => <QuoteCard key={t.testimonial_id} t={t} />)}</div>}
    </Section>
  );
}
