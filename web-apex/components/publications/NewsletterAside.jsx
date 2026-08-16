import Link from "next/link";
import Image from "next/image";
import { resolveMediaUrl } from "@/lib/media";
import Icon from "@/components/common/Icon";
import "./NewsletterAside.css";

function isUsable(p) {
  return typeof p === "string" && p.length > 1;
}

function fmtMonth(iso) {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    year: "numeric",
  });
}

export default function NewsletterAside({ newsletters = [] }) {
  if (!Array.isArray(newsletters) || newsletters.length === 0) return null;

  return (
    <div className="nl-aside">
      <h3 className="nl-aside__title">
        <Icon name="book" size={16} /> PSF Newsletters
      </h3>
      <div className="nl-aside__list">
        {newsletters.slice(0, 4).map((n) => {
          const thumb = resolveMediaUrl(n.thumbnail_path);
          return (
            <Link
              key={n.newsletter_id || n.slug}
              href={`/newsletters/${n.slug}`}
              className="nl-aside__card"
            >
              <div className="nl-aside__thumb">
                {isUsable(thumb) ? (
                  <Image
                    src={thumb}
                    alt={n.title_en || ""}
                    fill
                    sizes="64px"
                    style={{ objectFit: "cover" }}
                  />
                ) : (
                  <div className="nl-aside__thumb-fallback">
                    <Icon name="file" size={20} />
                  </div>
                )}
              </div>
              <div className="nl-aside__body">
                <div className="nl-aside__card-title">{n.title_en}</div>
                <div className="nl-aside__month">
                  {fmtMonth(n.publication_month)}
                </div>
              </div>
            </Link>
          );
        })}
      </div>
      <Link href="/newsletters" className="nl-aside__all">
        All newsletters <Icon name="arrowRight" size={14} />
      </Link>
    </div>
  );
}
