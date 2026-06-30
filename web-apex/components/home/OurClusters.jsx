import Link from "next/link";
import Section from "@/components/common/Section";
import Eyebrow from "@/components/common/Eyebrow";
import Icon from "@/components/common/Icon";
import "./OurClusters.css";

const CLUSTER_ICON_MAP = {
  AGRI: "cluster-agri",
  INDUSTRY: "cluster-industry",
  SERVICE: "cluster-service",
  TRADE: "cluster-trade",
  SPECIALIZED: "cluster-specialized",
};

export default function OurClusters({ clusters = [] }) {
  if (!Array.isArray(clusters) || clusters.length === 0) return null;

  return (
    <Section variant="tinted" padding="default" id="clusters">
      <div className="our-clusters__head">
        <Eyebrow>Our Five Clusters</Eyebrow>
        <h2>Organized to advocate, connect, and grow business.</h2>
        <p className="our-clusters__lead">
          The PSF private sector is structured into 5 sectoral clusters, each
          with dedicated leadership representing thousands of member
          organizations.
        </p>
      </div>

      <div className="our-clusters__grid">
        {clusters.map((c) => {
          const accent = c.accent_color || "#10b981";
          const iconName =
            CLUSTER_ICON_MAP[c.cluster_code] || "cluster-service";
          return (
            <Link
              key={c.cluster_id || c.slug}
              href={`/clusters/${c.slug}`}
              className="cluster-card"
              style={{ "--accent": accent }}
            >
              <div
                className="cluster-card__icon"
                style={{ background: accent }}
              >
                <Icon name={iconName} size={28} color="#fff" />
              </div>
              <h3 className="cluster-card__name">{c.name_en || c.name}</h3>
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
                Explore <Icon name="arrowRight" size={14} />
              </div>
            </Link>
          );
        })}
      </div>
    </Section>
  );
}
