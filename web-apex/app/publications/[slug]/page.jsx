import { notFound } from "next/navigation";
import Image from "next/image";
import { api } from "@/lib/api";
import PageHero from "@/components/common/PageHero";
import Section from "@/components/common/Section";
import Container from "@/components/common/Container";
import ContentArticle from "@/components/common/ContentArticle";
import Icon from "@/components/common/Icon";
import "./Publications.css";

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
    return { title: p.title_en || p.title, description: p.excerpt };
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

  const title = post.title_en || post.title || "Article";
  const body = post.body_en || post.body || "";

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
          <article className="pub-article">
            <div className="pub-article__meta">
              {post.published_at && (
                <span className="pub-article__meta-item">
                  <Icon name="calendar" size={14} />{" "}
                  {formatDate(post.published_at)}
                </span>
              )}
              {post.author_name && (
                <span className="pub-article__meta-item">
                  <Icon name="user" size={14} /> {post.author_name}
                </span>
              )}
            </div>

            {isUsablePath(post.cover_image_path) && (
              <div className="pub-article__cover">
                <Image
                  src={post.cover_image_path}
                  alt={title}
                  fill
                  sizes="(max-width: 880px) 100vw, 880px"
                  style={{ objectFit: "cover" }}
                  priority
                />
              </div>
            )}

            {body ? (
              <ContentArticle markdown={body} />
            ) : (
              <p className="pub-article__excerpt">{post.excerpt}</p>
            )}
          </article>
        </Container>
      </Section>
    </>
  );
}
