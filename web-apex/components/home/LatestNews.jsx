import Link from "next/link";
import Image from "next/image";
import Section from "@/components/common/Section";
import Eyebrow from "@/components/common/Eyebrow";
import Button from "@/components/common/Button";
import Icon from "@/components/common/Icon";
import { resolveMediaUrl } from "@/lib/media";
import { timeAgo } from "@/lib/format";
import "./LatestNews.css";

function isUsablePath(p) {
  return (
    typeof p === "string" &&
    p.length > 1 &&
    (p.startsWith("/") || p.startsWith("http"))
  );
}

export default function LatestNews({ posts = [] }) {
  if (!Array.isArray(posts) || posts.length === 0) return null;

  return (
    <Section padding="default" id="news">
      <div className="latest-news__head">
        <Eyebrow>PSF Media</Eyebrow>
        <h2>Our latest press releases</h2>
      </div>

      <div className="latest-news__grid">
        {posts.slice(0, 3).map((p) => {
          const img = resolveMediaUrl(p.featured_image_path);
          return (
            <Link
              key={p.article_id || p.slug}
              href={`/publications/${p.slug}`}
              className="news-card"
            >
              <div className="news-card__media">
                {isUsablePath(img) ? (
                  <Image
                    src={img}
                    alt={p.title_en || ""}
                    width={400}
                    height={225}
                    sizes="(max-width: 768px) 100vw, 33vw"
                    style={{
                      objectFit: "cover",
                      width: "100%",
                      height: "100%",
                    }}
                  />
                ) : (
                  <div className="news-card__media-fallback" />
                )}
                {p.category_label && (
                  <span className="news-card__tag">{p.category_label}</span>
                )}
              </div>
              <div className="news-card__body">
                <div className="news-card__meta">
                  {p.published_at ? timeAgo(p.published_at) : ""}
                  {p.author_name_cached ? ` · ${p.author_name_cached}` : ""}
                </div>
                <h3 className="news-card__title">{p.title_en}</h3>
                {p.excerpt_en && (
                  <p className="news-card__excerpt">{p.excerpt_en}</p>
                )}
                <div className="news-card__cta">
                  Read full article <Icon name="arrowRight" size={14} />
                </div>
              </div>
            </Link>
          );
        })}
      </div>

      <div className="latest-news__view-all">
        <Button
          href="/publications"
          variant="outline"
          size="lg"
          iconRight={<Icon name="arrowRight" size={18} />}
        >
          View all news
        </Button>
      </div>
    </Section>
  );
}
