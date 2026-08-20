import Link from "next/link";
import Image from "next/image";
import { api } from "@/lib/api";
import PageHero from "@/components/common/PageHero";
import Section from "@/components/common/Section";
import Container from "@/components/common/Container";
import Icon from "@/components/common/Icon";
import { resolveMediaUrl } from "@/lib/media";
import "./Gallery.css";

export const metadata = {
  title: "Gallery",
  description: "Photo galleries from PSF events, exhibitions, and activities.",
};

function isUsable(p) {
  return (
    typeof p === "string" &&
    p.length > 1 &&
    (p.startsWith("/") || p.startsWith("http"))
  );
}

export default async function GalleryIndex() {
  const data = await api.galleries({ limit: 60 }).catch(() => ({ items: [] }));
  const items = data.items || [];

  return (
    <>
      <PageHero
        title="Gallery"
        kicker="Moments & Milestones"
        subtitle="Photos from PSF events, exhibitions, forums, and the people driving Rwanda's private sector."
        breadcrumb={[
          { label: "Publications", href: "/publications" },
          { label: "Gallery" },
        ]}
      />

      <Section padding="default">
        <Container>
          {items.length === 0 ? (
            <div className="gal-empty">
              <Icon name="image" size={40} color="#94a3b8" />
              <p>No galleries published yet.</p>
            </div>
          ) : (
            <div className="gal-grid">
              {items.map((g) => {
                const cover = resolveMediaUrl(g.cover_image_path);
                return (
                  <Link
                    key={g.gallery_id}
                    href={`/gallery/${g.slug}`}
                    className="gal-card"
                  >
                    <div className="gal-card__media">
                      {isUsable(cover) ? (
                        <Image
                          src={cover}
                          alt={g.title_en || ""}
                          fill
                          sizes="(max-width: 768px) 100vw, (max-width: 1100px) 50vw, 33vw"
                          style={{ objectFit: "cover" }}
                        />
                      ) : (
                        <div className="gal-card__media-fallback">
                          <Icon name="image" size={32} color="#10b981" />
                        </div>
                      )}
                      <div className="gal-card__overlay">
                        <span className="gal-card__count">
                          <Icon name="image" size={14} /> {g.item_count}
                        </span>
                      </div>
                      {g.is_featured && (
                        <span className="gal-card__badge">Featured</span>
                      )}
                    </div>
                    <div className="gal-card__body">
                      <h3 className="gal-card__title">{g.title_en}</h3>
                      {g.description_en && (
                        <p className="gal-card__desc">{g.description_en}</p>
                      )}
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </Container>
      </Section>
    </>
  );
}
