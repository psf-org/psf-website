import Container from "@/components/common/Container";
import { resolveMediaUrl } from "@/lib/media";
import "./AdBanner.css";

// Advert band: banners with placement "site_ad" (Dashboard → Website content → Banners & adverts).
// Image 1600×400 (4:1, keep text inside the middle 80%), JPG or WebP under 400 KB. Up to two show; two sit side by side on wide screens.
export default function AdBanner({ items = [], label = "Partner" }) {
  const ads = items.filter((a) => a?.image_path).slice(0, 2);
  if (!ads.length) return null;
  return (
    <section className="adband" aria-label="Adverts">
      <Container>
        <div className={`adband__grid adband__grid--${ads.length}`}>
          {ads.map((a) => {
            const img = (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={resolveMediaUrl(a.image_path)} alt={a.image_alt_en || a.title_en || "Advert"} loading="lazy" decoding="async" />
            );
            const external = /^https?:\/\//.test(a.link_url || "");
            return (
              <figure className="adband__item" key={a.banner_id}>
                {a.link_url ? (
                  <a href={a.link_url} {...(external ? { target: "_blank", rel: "noopener sponsored" } : {})}>
                    {img}
                  </a>
                ) : (
                  img
                )}
                <figcaption className="adband__label">{label}</figcaption>
              </figure>
            );
          })}
        </div>
      </Container>
    </section>
  );
}
