import Link from "next/link";
import Image from "next/image";
import { api } from "@/lib/api";
import PageHero from "@/components/common/PageHero";
import Section from "@/components/common/Section";
import Container from "@/components/common/Container";
import Icon from "@/components/common/Icon";
import { timeAgo } from "@/lib/format";
import "./Publications.css";

export const metadata = {
  title: "Publications",
  description: "PSF press releases, articles, research, and policy briefs.",
};

const CATEGORIES = [
  { label: "All", slug: null },
  { label: "Press releases", slug: "press-release" },
  { label: "Articles", slug: "article" },
  { label: "Research", slug: "research" },
  { label: "Policy briefs", slug: "policy-brief" },
];

function isUsablePath(p) {
  return (
    typeof p === "string" &&
    p.length > 1 &&
    (p.startsWith("/") || p.startsWith("http"))
  );
}

export default async function PublicationsIndex({ searchParams }) {
  const params = (await searchParams) || {};
  const category = params?.category || null;

  const data = await api
    .posts({ category, limit: 24 })
    .catch(() => ({ items: [] }));
  const posts = Array.isArray(data.items) ? data.items : [];

  return (
    <>
      <PageHero
        title="Publications"
        kicker="PSF Media & Research"
        subtitle="Press releases, articles, policy briefs, and research output from PSF and our partners."
        breadcrumb={[{ label: "Publications" }]}
      />

      <Section padding="default">
        <Container>
          <div className="pub-filter">
            {CATEGORIES.map((c) => {
              const active = (c.slug || null) === (category || null);
              const href = c.slug
                ? `/publications?category=${c.slug}`
                : "/publications";
              return (
                <Link
                  key={c.label}
                  href={href}
                  className={`pub-chip ${active ? "pub-chip--active" : ""}`}
                >
                  {c.label}
                </Link>
              );
            })}
          </div>

          {posts.length === 0 ? (
            <div className="pub-empty">
              <Icon name="book" size={40} color="#94a3b8" />
              <p>No publications in this category yet.</p>
              <p className="pub-empty__hint">
                Check back soon — new content is added regularly.
              </p>
            </div>
          ) : (
            <div className="pub-grid">
              {posts.map((p) => (
                <Link
                  key={p.post_id || p.slug}
                  href={`/publications/${p.slug}`}
                  className="pub-card"
                >
                  <div className="pub-card__media">
                    {isUsablePath(p.cover_image_path) ? (
                      <Image
                        src={p.cover_image_path}
                        alt={p.title_en || p.title || ""}
                        fill
                        sizes="(max-width: 768px) 100vw, 33vw"
                        style={{ objectFit: "cover" }}
                      />
                    ) : (
                      <div className="pub-card__media-fallback" />
                    )}
                    {p.category_label && (
                      <span className="pub-card__tag">{p.category_label}</span>
                    )}
                  </div>
                  <div className="pub-card__body">
                    <div className="pub-card__meta">
                      {p.published_at ? timeAgo(p.published_at) : "Recent"}
                    </div>
                    <h3 className="pub-card__title">{p.title_en || p.title}</h3>
                    {p.excerpt && (
                      <p className="pub-card__excerpt">{p.excerpt}</p>
                    )}
                    <span className="pub-card__cta">
                      Read more <Icon name="arrowRight" size={14} />
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </Container>
      </Section>
    </>
  );
}
