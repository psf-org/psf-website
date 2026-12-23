import Link from "next/link";
import Section from "@/components/common/Section";
import Eyebrow from "@/components/common/Eyebrow";
import Icon from "@/components/common/Icon";
import { HOMEPAGE_SERVICES } from "@/config/services";
import { HOMEPAGE_SERVICES_FR as FR } from "@/config/services-content-fr";
import L from "@/components/common/L";
import "./ServicesStrip.css";

export default function ServicesStrip() {
  return (
    <Section padding="tight">
      <div className="services-strip__head">
        <Eyebrow><L en="What we do" fr="Ce que nous faisons" /></Eyebrow>
        <h2><L en="PSF services" fr="Les services de la PSF" /></h2>
      </div>

      <div className="services-strip__grid">
        {HOMEPAGE_SERVICES.map((s) => (
          <Link
            key={s.slug}
            href={`/services/${s.slug}`}
            className="service-tile"
          >
            <div className="service-tile__icon">
              <Icon name={s.icon} size={24} color="#10b981" />
            </div>
            <h3 className="service-tile__title"><L en={s.title} fr={FR[s.slug]?.title} /></h3>
            <p className="service-tile__blurb"><L en={s.blurb} fr={FR[s.slug]?.blurb} /></p>
            <div className="service-tile__cta">
              <L en="Learn more" fr="En savoir plus" /> <Icon name="arrowRight" size={14} />
            </div>
          </Link>
        ))}
      </div>

      <div style={{ textAlign: "center", marginTop: "2.5rem" }}>
        <Link
          href="/services"
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "0.5rem",
            fontWeight: 600,
            color: "#10b981",
            textDecoration: "none",
          }}
        >
          <L en="Explore all services" fr="Voir tous les services" /> <Icon name="arrowRight" size={16} />
        </Link>
      </div>
    </Section>
  );
}
