import Link from "next/link";
import { shareMeta } from "@/lib/seo";
import { notFound } from "next/navigation";
import { api } from "@/lib/api";
import Section from "@/components/common/Section";
import Container from "@/components/common/Container";
import PageHero from "@/components/common/PageHero";
import PdfViewer from "@/components/publications/PdfViewer";
import Icon from "@/components/common/Icon";
import { resolveMediaUrl } from "@/lib/media";
import "./../Newsletters.css";
import L from "@/components/common/L";

function fmtMonth(iso) {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });
}
function fmtSize(bytes) {
  if (!bytes) return "";
  const mb = bytes / (1024 * 1024);
  return mb >= 1 ? `${mb.toFixed(1)} MB` : `${Math.round(bytes / 1024)} KB`;
}

export async function generateMetadata({ params }) {
  const { slug } = await params;
  try {
    const n = await api.newsletter(slug);
    return shareMeta({ title: n.title_en, description: n.description_en, image: n.thumbnail_path, path: `/newsletters/${slug}`, type: "article" });
  } catch {
    return { title: "Newsletter" };
  }
}

export default async function NewsletterDetail({ params }) {
  const { slug } = await params;

  let n;
  try {
    n = await api.newsletter(slug);
  } catch (e) {
    if (e?.status === 404) notFound();
    throw e;
  }

  const pdf = resolveMediaUrl(n.pdf_path);

  return (
    <>
      <PageHero
        title={n.title_en}
        kicker={`PSF Newsletter · ${fmtMonth(n.publication_month)}`}
        breadcrumb={[
          { label: "Newsletters", href: "/newsletters" },
          { label: n.title_en },
        ]}
      />

      <Section padding="default">
        <Container>
          <div className="nl-detail">
            {n.description_en && (
              <p className="nl-detail__desc"><L en={n.description_en} fr={n.description_fr} /></p>
            )}

            <div className="nl-detail__meta">
              {n.pdf_size_bytes && (
                <span className="nl-detail__meta-item">
                  <Icon name="file" size={15} /> PDF ·{" "}
                  {fmtSize(n.pdf_size_bytes)}
                </span>
              )}
              {n.published_at && (
                <span className="nl-detail__meta-item">
                  <Icon name="calendar" size={15} /> Published{" "}
                  {fmtMonth(n.publication_month)}
                </span>
              )}
            </div>

            <PdfViewer src={pdf} title={n.title_en} allowDownload={true} />

            <div className="nl-detail__back">
              <Link href="/newsletters" className="nl-detail__back-link">
                <Icon name="arrowLeft" size={16} /> All newsletters
              </Link>
            </div>
          </div>
        </Container>
      </Section>
    </>
  );
}
