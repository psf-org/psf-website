import Link from "next/link";
import Section from "@/components/common/Section";
import Eyebrow from "@/components/common/Eyebrow";
import Icon from "@/components/common/Icon";
import { HOMEPAGE_SERVICES } from "@/config/services";
import "./ServicesStrip.css";

export default function ServicesStrip() {
  return (
    <Section padding="default">
      <div className="services-strip__head">
        <Eyebrow>What We Do</Eyebrow>
        <h2>PSF Services</h2>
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
            <h3 className="service-tile__title">{s.title}</h3>
            <p className="service-tile__blurb">{s.blurb}</p>
            <div className="service-tile__cta">
              Learn more <Icon name="arrowRight" size={14} />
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
          Explore all services <Icon name="arrowRight" size={16} />
        </Link>
      </div>
    </Section>
  );
}
