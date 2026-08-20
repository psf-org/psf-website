import Link from "next/link";
import Image from "next/image";
import { api } from "@/lib/api";
import PageHero from "@/components/common/PageHero";
import Section from "@/components/common/Section";
import Container from "@/components/common/Container";
import Icon from "@/components/common/Icon";
import { resolveMediaUrl } from "@/lib/media";
import "./Newsletters.css";

export const metadata = {
  title: "Newsletters",
  description:
    "Read and download PSF newsletters — monthly updates on private sector news, advocacy, and events.",
};

function isUsable(p) {
  return typeof p === "string" && p.length > 1;
}
function fmtMonth(iso) {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });
}

export default async function NewslettersIndex() {
  const data = await api
    .newsletters({ limit: 24 })
    .catch(() => ({ items: [] }));
  const items = data.items || [];

  return (
    <>
      <PageHero
        title="Newsletters"
        kicker="PSF Media"
        subtitle="Monthly updates on private-sector news, advocacy wins, and member opportunities. Read online or download."
        breadcrumb={[{ label: "Newsletters" }]}
      />

      <Section padding="default">
        <Container>
          {items.length === 0 ? (
            <div className="nl-empty">
              <Icon name="book" size={40} color="#94a3b8" />
              <p>No newsletters published yet.</p>
            </div>
          ) : (
            <div className="nl-grid">
              {items.map((n) => {
                const thumb = resolveMediaUrl(n.thumbnail_path);
                return (
                  <Link
                    key={n.newsletter_id || n.slug}
                    href={`/newsletters/${n.slug}`}
                    className="nl-card"
                  >
                    <div className="nl-card__cover">
                      {isUsable(thumb) ? (
                        <Image
                          src={thumb}
                          alt={n.title_en || ""}
                          fill
                          sizes="(max-width:768px) 100vw, 33vw"
                          style={{ objectFit: "cover" }}
                        />
                      ) : (
                        <div className="nl-card__cover-fallback">
                          <Icon name="file" size={36} />
                        </div>
                      )}
                      {n.is_featured && (
                        <span className="nl-card__badge">Featured</span>
                      )}
                    </div>
                    <div className="nl-card__body">
                      <div className="nl-card__month">
                        {fmtMonth(n.publication_month)}
                      </div>
                      <h3 className="nl-card__title">{n.title_en}</h3>
                      {n.description_en && (
                        <p className="nl-card__desc">{n.description_en}</p>
                      )}
                      <span className="nl-card__cta">
                        Read newsletter <Icon name="arrowRight" size={14} />
                      </span>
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
