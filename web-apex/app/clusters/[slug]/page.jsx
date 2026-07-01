import { notFound } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { api } from "@/lib/api";
import Section from "@/components/common/Section";
import Container from "@/components/common/Container";
import Eyebrow from "@/components/common/Eyebrow";
import Icon from "@/components/common/Icon";
import ClusterContent from "@/components/clusters/ClusterContent";
import LeadershipTimeline from "@/components/clusters/LeadershipTimeline";
import AssociationsList from "@/components/clusters/AssociationsList";
import RequestAssociationsBlock from "@/components/clusters/RequestAssociationsBlock";
import "@/components/clusters/ClusterDetail.css";

export async function generateMetadata({ params }) {
  try {
    const c = await api.cluster(params.slug);
    return {
      title: c.name_en,
      description: c.tagline_en || c.description_en?.slice(0, 160),
    };
  } catch {
    return { title: "Cluster" };
  }
}

export default async function ClusterDetailPage({ params }) {
  let cluster;
  try {
    cluster = await api.cluster(params.slug);
  } catch (e) {
    if (e.status === 404) notFound();
    throw e;
  }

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

      {/* Description + content */}
      <Section padding="default">
        <Container>
          <div className="cluster-grid">
            <div className="cluster-grid__main">
              {cluster.description_en && (
                <div className="cluster-grid__lead">
                  {cluster.description_en}
                </div>
              )}
              {cluster.content_en && (
                <ClusterContent markdown={cluster.content_en} />
              )}
            </div>

            <aside className="cluster-grid__side">
              {cluster.current_leader && (
                <div
                  className="cluster-leader-card"
                  style={{ "--accent": accent }}
                >
                  <div className="cluster-leader-card__head">
                    <Eyebrow>Cluster Lead</Eyebrow>
                  </div>
                  {cluster.current_leader.staff_photo_path ? (
                    <Image
                      src={cluster.current_leader.staff_photo_path}
                      alt={cluster.current_leader.staff_name_cached}
                      width={120}
                      height={120}
                      className="cluster-leader-card__photo"
                    />
                  ) : (
                    <div className="cluster-leader-card__photo cluster-leader-card__photo--blank">
                      <Icon name="user" size={48} color="#94a3b8" />
                    </div>
                  )}
                  <div className="cluster-leader-card__name">
                    {cluster.current_leader.staff_name_cached}
                  </div>
                  <div className="cluster-leader-card__title">
                    {cluster.current_leader.title}
                  </div>
                  {cluster.current_leader.bio_en && (
                    <p className="cluster-leader-card__bio">
                      {cluster.current_leader.bio_en}
                    </p>
                  )}
                </div>
              )}
            </aside>
          </div>
        </Container>
      </Section>

      {/* Leadership timeline (historical) */}
      {cluster.leadership_history && cluster.leadership_history.length > 0 && (
        <Section variant="tinted" padding="default">
          <Container>
            <div
              style={{
                maxWidth: 720,
                margin: "0 auto var(--s-7)",
                textAlign: "center",
              }}
            >
              <Eyebrow>Leadership Through Time</Eyebrow>
              <h2>Past cluster leaders</h2>
            </div>
            <LeadershipTimeline
              leaders={cluster.leadership_history}
              accentColor={accent}
            />
          </Container>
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
