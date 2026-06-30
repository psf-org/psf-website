"use client";

import { useEffect, useState, useCallback } from "react";
import Image from "next/image";
import Container from "@/components/common/Container";
import Eyebrow from "@/components/common/Eyebrow";
import Button from "@/components/common/Button";
import Icon from "@/components/common/Icon";
import "./Hero.css";

const DEFAULT_SLIDES = [
  {
    title: "Rwanda's voice for business.",
    subtitle:
      "5 sectoral clusters · 3,500+ member organizations · since 1999. A unified platform for advocacy, growth, and connection.",
    eyebrow: "PRIVATE SECTOR FEDERATION",
    cta_primary_label: "Discover our clusters",
    cta_primary_url: "/clusters",
    cta_secondary_label: "Become a member",
    cta_secondary_url: "/membership",
    image_path: null,
  },
];

function isUsableImagePath(p) {
  return (
    typeof p === "string" &&
    p.length > 1 &&
    p.startsWith("/") &&
    !p.includes(" ")
  );
}

export default function Hero({ slides = [] }) {
  const items = slides.length > 0 ? slides : DEFAULT_SLIDES;
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [imgFailed, setImgFailed] = useState({});

  const next = useCallback(
    () => setIndex((i) => (i + 1) % items.length),
    [items.length],
  );
  const prev = useCallback(
    () => setIndex((i) => (i - 1 + items.length) % items.length),
    [items.length],
  );

  useEffect(() => {
    if (items.length <= 1 || paused) return;
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    const id = setInterval(next, 7000);
    return () => clearInterval(id);
  }, [items.length, paused, next]);

  const slide = items[index] || DEFAULT_SLIDES[0];
  const showImage = isUsableImagePath(slide.image_path) && !imgFailed[index];

  return (
    <section
      className="hero"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      aria-label="Featured highlights"
    >
      <div className="hero__media">
        {showImage ? (
          <Image
            src={slide.image_path}
            alt=""
            fill
            priority
            sizes="100vw"
            style={{ objectFit: "cover" }}
            onError={() => setImgFailed((m) => ({ ...m, [index]: true }))}
          />
        ) : (
          <div className="hero__media-fallback" />
        )}
        <div className="hero__overlay" />
      </div>

      <Container className="hero__content">
        <div className="hero__text">
          {slide.eyebrow && (
            <Eyebrow color="rgba(255,255,255,0.9)">{slide.eyebrow}</Eyebrow>
          )}
          <h1 className="hero__title">{slide.title}</h1>
          {slide.subtitle && <p className="hero__subtitle">{slide.subtitle}</p>}

          <div className="hero__ctas">
            {slide.cta_primary_label && (
              <Button
                href={slide.cta_primary_url || "/"}
                variant="primary"
                size="lg"
                iconRight={<Icon name="arrowRight" size={18} />}
              >
                {slide.cta_primary_label}
              </Button>
            )}
            {slide.cta_secondary_label && (
              <Button
                href={slide.cta_secondary_url || "/membership"}
                variant="white"
                size="lg"
              >
                {slide.cta_secondary_label}
              </Button>
            )}
          </div>
        </div>
      </Container>

      {items.length > 1 && (
        <>
          <div
            className="hero__dots"
            role="tablist"
            aria-label="Slide selector"
          >
            {items.map((_, i) => (
              <button
                key={i}
                type="button"
                className={`hero__dot ${i === index ? "hero__dot--active" : ""}`}
                aria-label={`Slide ${i + 1}`}
                aria-selected={i === index}
                onClick={() => setIndex(i)}
              />
            ))}
          </div>
          <button
            type="button"
            className="hero__nav hero__nav--prev"
            aria-label="Previous slide"
            onClick={prev}
          >
            <Icon name="chevronLeft" size={24} color="#fff" />
          </button>
          <button
            type="button"
            className="hero__nav hero__nav--next"
            aria-label="Next slide"
            onClick={next}
          >
            <Icon name="chevronRight" size={24} color="#fff" />
          </button>
        </>
      )}
    </section>
  );
}
