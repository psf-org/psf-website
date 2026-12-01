import Image from "next/image";
import Link from "next/link";
import Section from "@/components/common/Section";
import Eyebrow from "@/components/common/Eyebrow";
import "./StoriesShowcase.css";

// Home page: a short, light teaser (GUIDE-022). Up to three stories as compact cards (small picture, one line of
// impact) and up to three one-line testimonials. The full stories and quotes live on /stories.
const initials = (n = "") => n.split(/\s+/).slice(0, 2).map((p) => p[0]).join("").toUpperCase();
const clip = (t = "", n = 140) => (t.length > n ? `${t.slice(0, n).replace(/\s+\S*$/, "")}…` : t);

export default function StoriesShowcase({ stories = [], testimonials = [] }) {
  if (!stories.length && !testimonials.length) return null;
  const quotes = testimonials.slice(0, stories.length ? 3 : 6);
  return (
    <Section variant="tinted" padding="tight">
      <div className="hs-head">
        <div>
          <Eyebrow>Success stories</Eyebrow>
          <h2>Businesses growing with PSF</h2>
        </div>
        <Link href="/stories" className="hs-all">All stories →</Link>
      </div>
      {stories.length > 0 && (
        <div className="hs-stories">
          {stories.slice(0, 3).map((s) => (
            <Link key={s.story_id || s.slug} href={`/stories/${s.slug}`} className="hs-story">
              <div className="hs-story__media">
                {s.cover_image_path
                  ? <Image src={s.cover_image_path} alt="" fill sizes="(max-width: 700px) 30vw, 140px" style={{ objectFit: "cover" }} />
                  : <span aria-hidden="true">“</span>}
              </div>
              <div className="hs-story__body">
                <p className="hs-story__org">{s.organization}{s.location ? ` · ${s.location}` : ""}</p>
                <h3>{s.title_en}</h3>
                {s.impact?.[0]
                  ? <p className="hs-story__stat"><b>{s.impact[0].value}</b> {s.impact[0].label}</p>
                  : s.person_name && <p className="hs-story__who">{s.person_name}{s.person_role ? `, ${s.person_role}` : ""}</p>}
              </div>
            </Link>
          ))}
        </div>
      )}
      {quotes.length > 0 && (
        <div className="hs-quotes">
          {quotes.map((t) => (
            <figure key={t.testimonial_id} className="hs-quote">
              <blockquote>“{clip(t.body)}”</blockquote>
              <figcaption>
                <span className="hs-quote__avatar" aria-hidden="true">{initials(t.submitter_name)}</span>
                <span><b>{t.submitter_name}</b>{t.submitter_organization ? <small>{t.submitter_organization}</small> : null}</span>
                {t.rating > 0 && <span className="hs-quote__stars" aria-label={`${t.rating} out of 5`}>{"★".repeat(t.rating)}</span>}
              </figcaption>
            </figure>
          ))}
        </div>
      )}
    </Section>
  );
}
