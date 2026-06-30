"use client";

import Image from "next/image";
import Section from "@/components/common/Section";
import Eyebrow from "@/components/common/Eyebrow";
import "./PartnersMarquee.css";

function usable(p) {
  return typeof p === "string" && p.length > 1;
}

export default function PartnersMarquee({ partners = [] }) {
  if (!Array.isArray(partners) || partners.length === 0) return null;
  const loop = [...partners, ...partners];

  return (
    <Section padding="tight">
      <div className="partners__head">
        <Eyebrow>Partners & Stakeholders</Eyebrow>
      </div>
      <div className="partners__track">
        <div className="partners__strip">
          {loop.map((p, i) => (
            <a
              key={`${p.partner_id || p.name}-${i}`}
              href={p.website_url || "#"}
              target={p.website_url ? "_blank" : undefined}
              rel="noopener noreferrer"
              className="partner-tile"
              aria-label={p.name}
            >
              {usable(p.logo_path) ? (
                <Image
                  src={p.logo_path}
                  alt={p.name || ""}
                  width={140}
                  height={60}
                  style={{ objectFit: "contain" }}
                />
              ) : (
                <span className="partner-tile__name">
                  {p.name || "Partner"}
                </span>
              )}
            </a>
          ))}
        </div>
      </div>
    </Section>
  );
}
