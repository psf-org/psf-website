import Image from "next/image";
import Link from "next/link";
import "./Stories.css";

const initials = (n = "") => n.split(/\s+/).slice(0, 2).map((p) => p[0]).join("").toUpperCase();

export function StoryCard({ s, large = false }) {
  return (
    <Link href={`/stories/${s.slug}`} className={`story-card ${large ? "story-card--large" : ""}`}>
      <div className="story-card__media">
        {s.cover_image_path ? <Image src={s.cover_image_path} alt="" fill sizes={large ? "(max-width: 900px) 100vw, 60vw" : "(max-width: 900px) 100vw, 30vw"} style={{ objectFit: "cover" }} />
          : <div className="story-card__placeholder" aria-hidden="true">“</div>}
        {s.impact?.[0] && <span className="story-card__stat"><b>{s.impact[0].value}</b> {s.impact[0].label}</span>}
      </div>
      <div className="story-card__body">
        <p className="story-card__org">{s.organization}{s.location ? ` · ${s.location}` : ""}</p>
        <h3>{s.title_en}</h3>
        {large && <blockquote>“{s.quote_en}”</blockquote>}
        <span className="story-card__who">
          <span className="story-card__avatar">{s.person_photo_path ? <Image src={s.person_photo_path} alt="" width={36} height={36} /> : initials(s.person_name)}</span>
          <span><b>{s.person_name}</b>{s.person_role ? `, ${s.person_role}` : ""}</span>
        </span>
      </div>
    </Link>
  );
}

const SHORT = 180;
function shorten(text = "") {
  const t = text.trim();
  if (t.length <= SHORT) return [t, false];
  return [t.slice(0, SHORT).replace(/\s+\S*$/, "") + "…", true];
}

// GUIDE-029: compact testimonial card: who first, a short quote, "Read more" for long ones (no script needed).
export function QuoteCard({ t }) {
  const [short, long] = shorten(t.body);
  return (
    <figure className="quote-card">
      <figcaption>
        <span className="quote-card__avatar" aria-hidden="true">{initials(t.submitter_name)}</span>
        <span className="quote-card__who"><b>{t.submitter_name}</b>{t.submitter_organization ? <span>{t.submitter_organization}</span> : null}</span>
        {t.rating > 0 && <span className="quote-card__stars" aria-label={`${t.rating} out of 5`}>{"★".repeat(t.rating)}<i>{"★".repeat(5 - t.rating)}</i></span>}
      </figcaption>
      {long ? (
        <details className="quote-card__more">
          <summary><span className="quote-card__q">“{short}”</span> <span className="quote-card__toggle">Read more</span></summary>
          <blockquote>“{t.body.trim()}”</blockquote>
        </details>
      ) : <blockquote>“{short}”</blockquote>}
    </figure>
  );
}
