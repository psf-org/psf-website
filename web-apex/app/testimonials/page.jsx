import { api } from "@/lib/api";
import PageHero from "@/components/common/PageHero";
import Section from "@/components/common/Section";
import Container from "@/components/common/Container";
import Icon from "@/components/common/Icon";
import "./Testimonials.css";

export const metadata = {
  title: "Voices from our members",
  description:
    "What Rwanda's business community says about the Private Sector Federation — testimonials from members, partners, and event participants.",
};

function initials(name) {
  if (!name) return "PSF";
  const parts = name.trim().split(/\s+/).slice(0, 2);
  return parts.map((p) => p[0]?.toUpperCase() || "").join("") || "PSF";
}

// Deterministic accent per card so the grid feels lively but stable
const ACCENTS = [
  { bg: "var(--psf-green-50, #ecfdf5)", fg: "var(--psf-green-700, #047857)" },
  { bg: "var(--psf-orange-50, #fff7ed)", fg: "var(--psf-orange-700, #c2410c)" },
  { bg: "#eff6ff", fg: "#1d4ed8" },
  { bg: "#faf5ff", fg: "#7e22ce" },
];

export default async function TestimonialsPage() {
  const data = await api
    .testimonials({ page: 1, size: 48 })
    .catch(() => ({ items: [], total: 0 }));
  const items = Array.isArray(data.items) ? data.items : [];

  return (
    <>
      <PageHero
        title="Voices from our members"
        kicker="Testimonials"
        subtitle="What Rwanda's business community says about working with PSF — from members, partners, and event participants."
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
                Have a story to share?{" "}
                <a href="/feedback">Tell us about your experience →</a>
              </p>
            </div>
          ) : (
            <>
              <div className="tst-grid">
                {items.map((tItem, i) => {
                  const accent = ACCENTS[i % ACCENTS.length];
                  return (
                    <figure key={tItem.message_id || i} className="tst-card">
                      <div className="tst-card__quote-mark" aria-hidden="true">
                        <Icon name="quote" size={28} />
                      </div>
                      <blockquote className="tst-card__text">
                        {tItem.display_text}
                      </blockquote>
                      <figcaption className="tst-card__author">
                        <span
                          className="tst-card__avatar"
                          style={{ background: accent.bg, color: accent.fg }}
                        >
                          {initials(tItem.submitter_name)}
                        </span>
                        <span className="tst-card__author-meta">
                          <span className="tst-card__author-name">
                            {tItem.submitter_name || "PSF Member"}
                          </span>
                          {(tItem.submitter_organization ||
                            tItem.service_category) && (
                            <span className="tst-card__author-org">
                              {tItem.submitter_organization ||
                                tItem.service_category}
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
                <p>We'd love to hear how PSF has supported your business.</p>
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
