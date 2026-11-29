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

export function QuoteCard({ t }) {
  return (
    <figure className="quote-card">
      {t.rating > 0 && <div className="quote-card__stars" aria-label={`${t.rating} out of 5`}>{"★".repeat(t.rating)}<span>{"★".repeat(5 - t.rating)}</span></div>}
      <blockquote>“{t.body}”</blockquote>
      <figcaption><b>{t.submitter_name}</b>{t.submitter_organization ? <span>{t.submitter_organization}</span> : null}</figcaption>
    </figure>
  );
}
