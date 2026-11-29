import { api } from "@/lib/api";
import PageHero from "@/components/common/PageHero";
import Section from "@/components/common/Section";
import Container from "@/components/common/Container";
import Icon from "@/components/common/Icon";
import "./Testimonials.css";

export const metadata = {
  title: "Voices — What our members say",
  description:
    "Testimonials from PSF members, partners, and event participants.",
};

function initials(name) {
  if (!name || name === "Anonymous") return "PSF";
  const parts = name.trim().split(/\s+/).slice(0, 2);
  return parts.map((p) => p[0]?.toUpperCase() || "").join("") || "PSF";
}

const ACCENTS = [
  { bg: "#ecfdf5", fg: "#047857" },
  { bg: "#fff7ed", fg: "#c2410c" },
  { bg: "#eff6ff", fg: "#1d4ed8" },
  { bg: "#faf5ff", fg: "#7e22ce" },
];

export default async function TestimonialsPage() {
  // Same signature as the homepage: api.testimonials(limit)
  const data = await api
    .testimonials(48)
    .catch(() => ({ items: [], total: 0 }));
  const items = (Array.isArray(data.items) ? data.items : []).filter(
    (t) => t.body || t.display_text,
  );

  return (
    <>
      <PageHero
        title="Voices: What our members are saying"
        kicker="Testimonials"
        subtitle="Real words from Rwanda's business community about working with PSF."
        breadcrumb={[
          { label: "Publications", href: "/publications" },
          { label: "Testimonials" },
        ]}
      />

      <Section padding="default">
        <Container>
          {items.length === 0 ? (
            <div className="tst-empty">
              <Icon name="quote" size={40} color="#94a3b8" />
              <p>No testimonials published yet.</p>
              <p className="tst-empty__hint">
                Have a story? <a href="/feedback">Share your experience →</a>
              </p>
            </div>
          ) : (
            <>
              <div className="tst-grid">
                {items.map((t, i) => {
                  const accent = ACCENTS[i % ACCENTS.length];
                  const text = t.body || t.display_text;
                  return (
                    <figure
                      key={t.message_id || t.id || i}
                      className="tst-card"
                    >
                      <div className="tst-card__quote" aria-hidden="true">
                        <Icon name="quote" size={26} />
                      </div>
                      {t.rating > 0 && (
                        <div className="tst-card__stars" aria-label={`Rated ${t.rating} out of 5`}>
                          {[1, 2, 3, 4, 5].map((n) => (
                            <Icon key={n} name="star" size={15} color={n <= t.rating ? "#ee7f24" : "#cbd5e1"} />
                          ))}
                        </div>
                      )}
                      <blockquote className="tst-card__text">{text}</blockquote>
                      <figcaption className="tst-card__author">
                        <span
                          className="tst-card__avatar"
                          style={{ background: accent.bg, color: accent.fg }}
                        >
                          {initials(t.submitter_name)}
                        </span>
                        <span className="tst-card__meta">
                          <span className="tst-card__name">
                            {t.submitter_name || "PSF Member"}
                          </span>
                          {(t.submitter_organization || t.service_category) && (
                            <span className="tst-card__org">
                              {t.submitter_organization || t.service_category}
                            </span>
                          )}
                        </span>
                      </figcaption>
                    </figure>
                  );
                })}
              </div>

              <div className="tst-cta">
                <h3>Want to share your experience?</h3>
                <p>Tell us how PSF has supported your business.</p>
                <a href="/feedback" className="tst-cta__btn">
                  Share your story <Icon name="arrowRight" size={16} />
                </a>
              </div>
            </>
          )}
        </Container>
      </Section>
    </>
  );
}
