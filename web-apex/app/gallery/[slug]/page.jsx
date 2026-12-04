import { notFound } from "next/navigation";
import { shareMeta } from "@/lib/seo";
import { api } from "@/lib/api";
import PageHero from "@/components/common/PageHero";
import Section from "@/components/common/Section";
import Container from "@/components/common/Container";
import GalleryView from "@/components/gallery/GalleryView";
import { resolveMediaUrl } from "@/lib/media";
import "./../Gallery.css";

export async function generateMetadata({ params }) {
  const { slug } = await params;
  try {
    const g = await api.gallery(slug);
    return shareMeta({ title: g.title_en, description: g.description_en, image: g.cover_image_path || g.items?.[0]?.image_path, path: `/gallery/${slug}` });
  } catch {
    return { title: "Gallery" };
  }
}

export default async function GalleryDetail({ params }) {
  const { slug } = await params;

  let g;
  try {
    g = await api.gallery(slug);
  } catch (e) {
    if (e?.status === 404) notFound();
    throw e;
  }

  const photos = (g.items || []).map((it) => ({
    src: resolveMediaUrl(it.image_path),
    caption: it.caption_en || "",
    alt: it.alt_en || g.title_en || "",
    id: it.item_id,
  }));

  return (
    <>
      <PageHero
        title={g.title_en}
        kicker="Gallery"
        subtitle={g.description_en || undefined}
        breadcrumb={[
          { label: "Publications", href: "/publications" },
          { label: "Gallery", href: "/gallery" },
          { label: g.title_en },
        ]}
      />

      <Section padding="default">
        <Container>
          {photos.length === 0 ? (
            <div className="gal-empty">
              <p>Photos from this activity will appear here soon.</p>
            </div>
          ) : (
            <GalleryView photos={photos} title={g.title_en} cover={resolveMediaUrl(g.cover_image_path) || photos[0].src} />
          )}
        </Container>
      </Section>
    </>
  );
}
