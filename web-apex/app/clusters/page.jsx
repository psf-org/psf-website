import { api } from "@/lib/api";
import Link from "next/link";
import Section from "@/components/common/Section";
import Container from "@/components/common/Container";
import Eyebrow from "@/components/common/Eyebrow";
import Icon from "@/components/common/Icon";
import "@/components/home/OurClusters.css";

export const metadata = {
  title: "Clusters",
  description:
    "PSF's 5 sectoral clusters: Agriculture & Livestock, Industry, Service, Trade, and Specialized.",
};

const CLUSTER_ICON_MAP = {
  AGRI: "cluster-agri",
  INDUSTRY: "cluster-industry",
  SERVICE: "cluster-service",
  TRADE: "cluster-trade",
  SPECIALIZED: "cluster-specialized",
};

export default async function ClustersIndex() {
  const data = await api.clusters().catch(() => ({ items: [] }));
  const clusters = data.items || [];

  return (
    <>
      <Section variant="tinted" padding="loose">
        <Container>
          <div style={{ maxWidth: 720, margin: "0 auto", textAlign: "center" }}>
            <Eyebrow>Our Sectoral Structure</Eyebrow>
            <h1>The 5 PSF Clusters</h1>
            <p
              style={{
                color: "var(--psf-ink-700)",
                fontSize: "var(--fs-lg)",
                marginTop: "var(--s-3)",
              }}
            >
              Since the 2022 PSF restructuring, our private-sector members are
              organized into 5 sectoral clusters, each with dedicated leadership
              and member associations representing specific business
              communities.
            </p>
          </div>
        </Container>
      </Section>

      <Section padding="default">
        <Container>
          <div className="our-clusters__grid">
            {clusters.map((c) => {
              const accent = c.accent_color || "#10b981";
              const iconName =
                CLUSTER_ICON_MAP[c.cluster_code] || "cluster-service";
              return (
                <Link
                  key={c.cluster_id}
                  href={`/clusters/${c.slug}`}
                  className="cluster-card"
                  style={{ "--accent": accent }}
                >
                  <div
                    className="cluster-card__icon"
                    style={{ background: accent }}
                  >
                    <Icon name={iconName} size={28} color="white" />
                  </div>
                  <h3 className="cluster-card__name">{c.name_en}</h3>
                  {c.tagline_en && (
                    <p className="cluster-card__tagline">{c.tagline_en}</p>
                  )}
                  <div className="cluster-card__meta">
                    {c.current_leader_name ? (
                      <>
                        Led by <strong>{c.current_leader_name}</strong>
                      </>
                    ) : (
                      <em>Leadership to be announced</em>
                    )}
                  </div>
                  <div className="cluster-card__explore">
                    Open cluster <Icon name="arrowRight" size={14} />
                  </div>
                </Link>
              );
            })}
          </div>
        </Container>
      </Section>
    </>
  );
}
