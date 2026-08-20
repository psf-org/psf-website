import Link from "next/link";
import Image from "next/image";
import { api } from "@/lib/api";
import PageHero from "@/components/common/PageHero";
import Section from "@/components/common/Section";
import Container from "@/components/common/Container";
import Icon from "@/components/common/Icon";
import { resolveMediaUrl } from "@/lib/media";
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
  const page = Math.max(1, parseInt(params?.page || "1", 10) || 1);

  const data = await api
    .posts({ category, limit: 15, page })
    .catch(() => ({ items: [], total: 0, page: 1, pages: 0 }));

  const posts = Array.isArray(data.items) ? data.items : [];
  const pages = data.pages || 1;

  function pageHref(p) {
    const qs = new URLSearchParams();
    if (category) qs.set("category", category);
    if (p > 1) qs.set("page", String(p));
    const q = qs.toString();
    return `/publications${q ? `?${q}` : ""}`;
  }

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
            <>
              <div className="pub-grid">
                {posts.map((p) => {
                  const img = resolveMediaUrl(p.featured_image_path);
                  return (
                    <Link
                      key={p.article_id || p.slug}
                      href={`/publications/${p.slug}`}
                      className="pub-card"
                    >
                      <div className="pub-card__media">
                        {isUsablePath(img) ? (
                          <Image
                            src={img}
                            alt={p.title_en || ""}
                            fill
                            sizes="(max-width: 768px) 100vw, (max-width: 1100px) 50vw, 33vw"
                            style={{ objectFit: "cover" }}
                          />
                        ) : (
                          <div className="pub-card__media-fallback" />
                        )}
                      </div>
                      <div className="pub-card__body">
                        <div className="pub-card__meta">
                          {p.published_at ? timeAgo(p.published_at) : "Recent"}
                          {p.author_name_cached
                            ? ` · ${p.author_name_cached}`
                            : ""}
                        </div>
                        <h3 className="pub-card__title">{p.title_en}</h3>
                        {p.excerpt_en && (
                          <p className="pub-card__excerpt">{p.excerpt_en}</p>
                        )}
                        <span className="pub-card__cta">
                          Read more <Icon name="arrowRight" size={14} />
                        </span>
                      </div>
                    </Link>
                  );
                })}
              </div>

              {pages > 1 && (
                <nav className="pub-pagination" aria-label="Publications pages">
                  {page > 1 && (
                    <Link
                      href={pageHref(page - 1)}
                      className="pub-pagination__link"
                    >
                      <Icon name="chevronLeft" size={16} /> Previous
                    </Link>
                  )}
                  <span className="pub-pagination__info">
                    Page {page} of {pages}
                  </span>
                  {page < pages && (
                    <Link
                      href={pageHref(page + 1)}
                      className="pub-pagination__link"
                    >
                      Next <Icon name="chevronRight" size={16} />
                    </Link>
                  )}
                </nav>
              )}
            </>
          )}
        </Container>
      </Section>
    </>
  );
}
