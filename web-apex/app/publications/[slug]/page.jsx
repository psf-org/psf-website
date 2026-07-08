import Link from "next/link";
import { notFound } from "next/navigation";
import Image from "next/image";
import { api } from "@/lib/api";
import { SITE } from "@/config/site";
import PageHero from "@/components/common/PageHero";
import Section from "@/components/common/Section";
import Container from "@/components/common/Container";
import ContentArticle from "@/components/common/ContentArticle";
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
    return {
      title: p.title_en,
      description: p.excerpt_en || undefined,
      openGraph: {
        title: p.title_en,
        description: p.excerpt_en || undefined,
        images: isUsablePath(resolveMediaUrl(p.featured_image_path))
          ? [resolveMediaUrl(p.featured_image_path)]
          : undefined,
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

  const title = post.title_en || "Article";
  const body = post.body_en || "";
  const cover = resolveMediaUrl(post.featured_image_path);
  const shareUrl = `${SITE.url}/publications/${post.slug}`;
  const related = Array.isArray(post.related) ? post.related : [];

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
    <>
      <PageHero
        title={title}
        kicker={post.category_label || "Publication"}
        breadcrumb={[
          { label: "Publications", href: "/publications" },
          { label: title },
        ]}
      />

      <Section padding="default">
        <Container>
          <div className="pub-detail">
            <article className="pub-article">
              <div className="pub-article__meta">
                {post.published_at && (
                  <span className="pub-article__meta-item">
                    <Icon name="calendar" size={14} />{" "}
                    {formatDate(post.published_at)}
                  </span>
                )}
                {post.author_name_cached && (
                  <span className="pub-article__meta-item">
                    <Icon name="user" size={14} /> {post.author_name_cached}
                  </span>
                )}
              </div>

              {isUsablePath(cover) && (
                <div className="pub-article__cover">
                  <Image
                    src={cover}
                    alt={post.featured_image_alt_en || title}
                    fill
                    sizes="(max-width: 880px) 100vw, 880px"
                    style={{ objectFit: "cover" }}
                    priority
                  />
                </div>
              )}

              {/* Share row */}
              <div className="pub-share">
                <span className="pub-share__label">Share</span>
                {shareLinks.map((s) => (
                  <a
                    key={s.name}
                    href={s.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Share on ${s.name}`}
                    className="pub-share__link"
                  >
                    <Icon name={s.icon} size={16} />
                  </a>
                ))}
              </div>

              {body ? (
                <ContentArticle markdown={body} />
              ) : (
                <p className="pub-article__excerpt">{post.excerpt_en}</p>
              )}

              {Array.isArray(post.tags) && post.tags.length > 0 && (
                <div className="pub-tags">
                  {post.tags.map((t) => (
                    <span key={t} className="pub-tag">
                      #{t}
                    </span>
                  ))}
                </div>
              )}
            </article>

            {/* Related sidebar */}
            {related.length > 0 && (
              <aside className="pub-related">
                <h3 className="pub-related__title">More to read</h3>
                <div className="pub-related__list">
                  {related.map((r) => {
                    const rImg = resolveMediaUrl(r.featured_image_path);
                    return (
                      <Link
                        key={r.slug}
                        href={`/publications/${r.slug}`}
                        className="pub-related__card"
                      >
                        <div className="pub-related__media">
                          {isUsablePath(rImg) ? (
                            <Image
                              src={rImg}
                              alt={r.title_en || ""}
                              fill
                              sizes="120px"
                              style={{ objectFit: "cover" }}
                            />
                          ) : (
                            <div className="pub-card__media-fallback" />
                          )}
                        </div>
                        <div className="pub-related__body">
                          <div className="pub-related__card-title">
                            {r.title_en}
                          </div>
                          {r.published_at && (
                            <div className="pub-related__date">
                              {formatDate(r.published_at)}
                            </div>
                          )}
                        </div>
                      </Link>
                    );
                  })}
                </div>
                <Link href="/publications" className="pub-related__all">
                  View all publications <Icon name="arrowRight" size={14} />
                </Link>
              </aside>
            )}
          </div>
        </Container>
      </Section>
    </>
  );
}
