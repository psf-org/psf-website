// Step 16 (GUIDE-026): leaders from staff accounts, former heads, cluster website / more info.
import { notFound } from "next/navigation";
import { shareMeta } from "@/lib/seo";
import Image from "next/image";
import Link from "next/link";
import { api } from "@/lib/api";
import Section from "@/components/common/Section";
import Container from "@/components/common/Container";
import Eyebrow from "@/components/common/Eyebrow";
import Icon from "@/components/common/Icon";
import ClusterContent from "@/components/clusters/ClusterContent";
import ClusterPeople, { ClusterLinks } from "@/components/clusters/ClusterPeople";
import AssociationsList from "@/components/clusters/AssociationsList";
import RequestAssociationsBlock from "@/components/clusters/RequestAssociationsBlock";
import "@/components/clusters/ClusterDetail.css";

export async function generateMetadata({ params }) {
  try {
    const { slug } = await params;
    const c = await api.cluster(slug);
    return shareMeta({
      title: c.name_en,
      description: c.tagline_en || c.description_en,
      image: c.cover_image_path,
      path: `/clusters/${slug}`,
    });
  } catch {
    return { title: "Cluster" };
  }
}

export default async function ClusterDetailPage({ params }) {
  const { slug } = await params;
  let cluster;
  try {
    cluster = await api.cluster(slug);
  } catch (e) {
    if (e.status === 404) notFound();
    throw e;
  }
  // Step 16: leaders follow the staff accounts; links set in Dashboard → Clusters
  const extras = await api.clusterExtras(slug).catch(() => null);

  const accent = cluster.accent_color || "#10b981";

  return (
    <>
      {/* Hero — cover image with overlay */}
      <section className="cluster-hero" style={{ "--accent": accent }}>
        <div className="cluster-hero__media">
          {cluster.cover_image_path ? (
            <Image
              src={cluster.cover_image_path}
              alt=""
              fill
              priority
              sizes="100vw"
              style={{ objectFit: "cover" }}
            />
          ) : (
            <div className="cluster-hero__media-fallback" />
          )}
          <div className="cluster-hero__overlay" />
        </div>
        <Container className="cluster-hero__content">
          <nav className="cluster-hero__crumb" aria-label="Breadcrumb">
            <Link href="/">Home</Link>
            <Icon name="chevronRight" size={14} />
            <Link href="/clusters">Clusters</Link>
            <Icon name="chevronRight" size={14} />
            <span>{cluster.name_en}</span>
          </nav>

          <Eyebrow color="rgba(255,255,255,0.85)">
            {cluster.cluster_code}
          </Eyebrow>
          <h1 className="cluster-hero__title">{cluster.name_en}</h1>
          {cluster.tagline_en && (
            <p className="cluster-hero__tagline">{cluster.tagline_en}</p>
          )}
        </Container>
      </section>

      {extras && (extras.head || extras.chair || extras.past?.length > 0) && (
        <Section variant="tinted" padding="default">
          <ClusterPeople extras={extras} clusterName={cluster.name_en} accent={accent} />
        </Section>
      )}

      {(cluster.description_en || cluster.content_en) && (
        <Section padding="default">
          <div className="cluster-grid__main" style={{ maxWidth: 860, margin: "0 auto" }}>
            <Eyebrow>About this cluster</Eyebrow>
            {cluster.description_en && <div className="cluster-grid__lead">{cluster.description_en}</div>}
            {cluster.content_en && <ClusterContent markdown={cluster.content_en} />}
          </div>
        </Section>
      )}

      {extras && (extras.website_url || (extras.show_more_info && extras.more_info_url)) && (
        <Section padding="tight">
          <ClusterLinks extras={extras} clusterName={cluster.name_en} />
        </Section>
      )}

      {/* Associations: either public list, or request-access block */}
      <Section padding="default" id="associations">
        <Container>
          {cluster.associations_publicly_visible &&
          cluster.associations.length > 0 ? (
            <AssociationsList
              associations={cluster.associations}
              clusterName={cluster.name_en}
            />
          ) : (
            <RequestAssociationsBlock
              slug={cluster.slug}
              clusterName={cluster.name_en}
              currentLeaderName={cluster.current_leader?.staff_name_cached}
            />
          )}
        </Container>
      </Section>
    </>
  );
}
