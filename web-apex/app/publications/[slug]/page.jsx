import Link from "next/link";
import { notFound } from "next/navigation";
import Image from "next/image";
import { api } from "@/lib/api";
import { SITE } from "@/config/site";
import Section from "@/components/common/Section";
import Container from "@/components/common/Container";
import ContentArticle from "@/components/common/ContentArticle";
import NewsletterAside from "@/components/publications/NewsletterAside";
import Icon from "@/components/common/Icon";
import { resolveMediaUrl } from "@/lib/media";
import "./../Publications.css";

function formatDate(iso) {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

function isUsablePath(p) {
  return (
    typeof p === "string" &&
    p.length > 1 &&
    (p.startsWith("/") || p.startsWith("http"))
  );
}

export async function generateMetadata({ params }) {
  const { slug } = await params;
  try {
    const p = await api.post(slug);
    const cover = resolveMediaUrl(p.featured_image_path);
    return {
      title: p.title_en,
      description: p.excerpt_en || undefined,
      openGraph: {
        title: p.title_en,
        description: p.excerpt_en || undefined,
        images: isUsablePath(cover) ? [cover] : undefined,
      },
    };
  } catch {
    return { title: "Article" };
  }
}

export default async function PublicationDetail({ params }) {
  const { slug } = await params;

  let post;
  try {
    post = await api.post(slug);
  } catch (e) {
    if (e?.status === 404) notFound();
    throw e;
  }

  const newslettersData = await api
    .newsletters({ limit: 4 })
    .catch(() => ({ items: [] }));
  const newsletters = newslettersData.items || [];

  const title = post.title_en || "Article";
  const body = post.body_en || "";
  const cover = resolveMediaUrl(post.featured_image_path);
  const shareUrl = `${SITE.url}/publications/${post.slug}`;
  const related = Array.isArray(post.related) ? post.related : [];
  const tags = Array.isArray(post.tags) ? post.tags : [];

  const shareLinks = [
    {
      name: "X",
      icon: "twitter",
      href: `https://twitter.com/intent/tweet?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(title)}`,
    },
    {
      name: "Facebook",
      icon: "facebook",
      href: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`,
    },
    {
      name: "LinkedIn",
      icon: "linkedin",
      href: `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(shareUrl)}`,
    },
    {
      name: "Email",
      icon: "mail",
      href: `mailto:?subject=${encodeURIComponent(title)}&body=${encodeURIComponent(shareUrl)}`,
    },
  ];

  return (
    <article className="art">
      {/* Cover */}
      {isUsablePath(cover) && (
        <div className="art__cover">
          <Image
            src={cover}
            alt={post.featured_image_alt_en || title}
            fill
            priority
            sizes="100vw"
            style={{ objectFit: "cover" }}
          />
          <div className="art__cover-scrim" />
        </div>
      )}

      <Section padding="default">
        <Container>
          {/* TWO children only: main + aside */}
          <div className="art__layout">
            {/* ---------- Main reading column ---------- */}
            <div className="art__main">
              <nav className="art__crumb">
                <Link href="/publications">Publications</Link>
                <span aria-hidden="true">/</span>
                <span>{post.category_label || "Article"}</span>
              </nav>

              <h1 className="art__title">{title}</h1>

              {post.excerpt_en && (
                <p className="art__lead">{post.excerpt_en}</p>
              )}

              <div className="art__meta">
                {post.author_name_cached && (
                  <span className="art__meta-item">
                    <Icon name="user" size={15} /> {post.author_name_cached}
                  </span>
                )}
                {post.published_at && (
                  <span className="art__meta-item">
                    <Icon name="calendar" size={15} />{" "}
                    {formatDate(post.published_at)}
                  </span>
                )}
              </div>

              <div className="art__share">
                <span className="art__share-label">Share</span>
                <div className="art__share-links">
                  {shareLinks.map((s) => (
                    <a
                      key={s.name}
                      href={s.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Share on ${s.name}`}
                      className="art__share-link"
                    >
                      <Icon name={s.icon} size={16} />
                    </a>
                  ))}
                </div>
              </div>

              {/* Body */}
              <div className="art__body">
                {body ? (
                  <ContentArticle markdown={body} />
                ) : (
                  <p>{post.excerpt_en}</p>
                )}
              </div>

              {/* Tags */}
              {tags.length > 0 && (
                <div className="art__tags">
                  {tags.map((t) => (
                    <span key={t} className="art__tag">
                      #{t}
                    </span>
                  ))}
                </div>
              )}

              {/* Prev / Next — INSIDE the main column, at the bottom */}
              {(post.prev || post.next) && (
                <nav className="art__pager" aria-label="More articles">
                  {post.prev ? (
                    <Link
                      href={`/publications/${post.prev.slug}`}
                      className="art__pager-link art__pager-link--prev"
                    >
                      <span className="art__pager-dir">
                        <Icon name="arrowLeft" size={14} /> Previous
                      </span>
                      <span className="art__pager-title">
                        {post.prev.title_en}
                      </span>
                    </Link>
                  ) : (
                    <span />
                  )}
                  {post.next ? (
                    <Link
                      href={`/publications/${post.next.slug}`}
                      className="art__pager-link art__pager-link--next"
                    >
                      <span className="art__pager-dir">
                        Next <Icon name="arrowRight" size={14} />
                      </span>
                      <span className="art__pager-title">
                        {post.next.title_en}
                      </span>
                    </Link>
                  ) : (
                    <span />
                  )}
                </nav>
              )}
            </div>

            {/* ---------- Sidebar ---------- */}
            <aside className="art__aside">
              {related.length > 0 && (
                <div className="art__related">
                  <h3 className="art__related-title">More to read</h3>
                  <div className="art__related-list">
                    {related.map((r) => {
                      const rImg = resolveMediaUrl(r.featured_image_path);
                      return (
                        <Link
                          key={r.slug}
                          href={`/publications/${r.slug}`}
                          className="art__related-card"
                        >
                          <div className="art__related-thumb">
                            {isUsablePath(rImg) ? (
                              <Image
                                src={rImg}
                                alt={r.title_en || ""}
                                fill
                                sizes="80px"
                                style={{ objectFit: "cover" }}
                              />
                            ) : (
                              <div className="art__related-thumb-fallback" />
                            )}
                          </div>
                          <div className="art__related-body">
                            <div className="art__related-card-title">
                              {r.title_en}
                            </div>
                            {r.published_at && (
                              <div className="art__related-date">
                                {formatDate(r.published_at)}
                              </div>
                            )}
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                  <Link href="/publications" className="art__related-all">
                    All publications <Icon name="arrowRight" size={13} />
                  </Link>
                </div>
              )}

              <NewsletterAside newsletters={newsletters} />
            </aside>
          </div>
        </Container>
      </Section>
    </article>
  );
}
