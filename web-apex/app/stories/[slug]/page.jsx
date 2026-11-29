import { notFound } from "next/navigation";
import { shareMeta } from "@/lib/seo";
import { api } from "@/lib/api";
import TopicPage from "@/components/common/TopicPage";
import { StoryCard } from "@/components/stories/Stories";

const CLUSTER = { AGRI: "Agriculture & Livestock", TRADE: "Trade", INDUSTRY: "Industry", SERVICE: "Service", SPECIALIZED: "Specialized" };

async function load(slug) {
  try {
    return await api.story(slug);
  } catch (e) {
    if (e.status === 404) notFound();
    throw e;
  }
}

function embed(url) {
  if (!url) return null;
  const yt = url.match(/(?:youtu\.be\/|v=)([\w-]{11})/);
  if (yt) return `https://www.youtube-nocookie.com/embed/${yt[1]}`;
  const vm = url.match(/vimeo\.com\/(\d+)/);
  return vm ? `https://player.vimeo.com/video/${vm[1]}` : null;
}

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const s = await api.story(slug).catch(() => null);
  return s ? shareMeta({ title: s.title_en, description: s.quote_en, image: s.cover_image_path, path: `/stories/${slug}`, type: "article" }) : { title: "Success story" };
}

export default async function StoryPage({ params }) {
  const { slug } = await params;
  const s = await load(slug);
  const video = embed(s.video_url);
  const facts = [
    { label: "Business", value: s.organization },
    s.location && { label: "Location", value: s.location },
    s.cluster_code && { label: "Cluster", value: CLUSTER[s.cluster_code] || s.cluster_code },
    ...(s.impact || []).map((i) => ({ label: i.label, value: i.value })),
  ].filter(Boolean);
  return (
    <>
      <TopicPage kicker="Success story" title={s.title_en} lead={`“${s.quote_en}” — ${s.person_name}${s.person_role ? `, ${s.person_role}` : ""}`}
        image={s.cover_image_path} breadcrumb={[{ label: "Success stories", href: "/stories" }, { label: s.organization }]}
        markdown={s.story_en} facts={facts} related={[{ label: "All success stories", href: "/stories" }, { label: "Become a PSF member", href: "/membership" }]}>
        {video && (
          <div style={{ position: "relative", aspectRatio: "16 / 9", borderRadius: 16, overflow: "hidden", marginBottom: 28 }}>
            <iframe src={video} title={`Video: ${s.title_en}`} allow="encrypted-media; picture-in-picture" allowFullScreen loading="lazy" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", border: 0 }} />
          </div>
        )}
      </TopicPage>
      {s.more?.length > 0 && (
        <section style={{ maxWidth: "var(--container-width)", margin: "0 auto", padding: "0 var(--container-padding-x) var(--section-py)" }}>
          <h2 style={{ fontSize: 24, marginBottom: 18 }}>More stories</h2>
          <div className="stories-grid">{s.more.map((m) => <StoryCard key={m.story_id} s={m} />)}</div>
        </section>
      )}
    </>
  );
}
