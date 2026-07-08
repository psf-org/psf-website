"use client";

import { useRef } from "react";
import Image from "next/image";
import Section from "@/components/common/Section";
import Eyebrow from "@/components/common/Eyebrow";
import Icon from "@/components/common/Icon";
import { resolveMediaUrl } from "@/lib/media";
import "./PartnersMarquee.css";

function usable(p) {
  return typeof p === "string" && p.length > 1;
}

export default function PartnersMarquee({ partners = [] }) {
  const trackRef = useRef(null);

  if (!Array.isArray(partners) || partners.length === 0) return null;

  function nudge(dir) {
    const el = trackRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * 320, behavior: "smooth" });
  }

  return (
    <Section padding="tight">
      <div className="partners__head">
        <Eyebrow>Partners &amp; Stakeholders</Eyebrow>
        <h2 className="partners__title">Trusted by leading organizations</h2>
      </div>

      <div className="partners__viewport">
        <button
          type="button"
          className="partners__nav partners__nav--prev"
          aria-label="Previous partners"
          onClick={() => nudge(-1)}
        >
          <Icon name="chevronLeft" size={20} />
        </button>

        <div className="partners__track" ref={trackRef}>
          {partners.map((p, i) => {
            const logo = resolveMediaUrl(p.logo_path);
            return (
              <a
                key={`${p.partner_id || p.name}-${i}`}
                href={p.website_url || "#"}
                target={p.website_url ? "_blank" : undefined}
                rel="noopener noreferrer"
                className="partner-tile"
                aria-label={p.name}
                title={p.name}
              >
                {usable(logo) ? (
                  <Image
                    src={logo}
                    alt={p.name || ""}
                    width={160}
                    height={72}
                    style={{
                      objectFit: "contain",
                      width: "auto",
                      height: "auto",
                      maxHeight: 56,
                      maxWidth: 150,
                    }}
                  />
                ) : (
                  <span className="partner-tile__name">
                    {p.name || "Partner"}
                  </span>
                )}
              </a>
            );
          })}
        </div>

        <button
          type="button"
          className="partners__nav partners__nav--next"
          aria-label="Next partners"
          onClick={() => nudge(1)}
        >
          <Icon name="chevronRight" size={20} />
        </button>
      </div>
    </Section>
  );
}
