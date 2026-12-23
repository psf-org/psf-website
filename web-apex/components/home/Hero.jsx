"use client";

import { useEffect, useState, useCallback } from "react";
import Image from "next/image";
import Container from "@/components/common/Container";
import Eyebrow from "@/components/common/Eyebrow";
import Button from "@/components/common/Button";
import Icon from "@/components/common/Icon";
import { resolveMediaUrl } from "@/lib/media";
import { useI18n } from "@/lib/i18n-context";
import "./Hero.css";

const DEFAULT_SLIDES = [
  {
    title: "Rwanda's voice for business.",
    subtitle:
      "Representing and advocating for Rwanda's business community since 1999, through five clusters.",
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
    (p.startsWith("/") || p.startsWith("http")) &&
    !p.includes(" ")
  );
}

function normalizeSlide(raw, lang = "en") {
  const fr = lang === "fr";
  if (!raw) return DEFAULT_SLIDES[0];

  if ("banner_id" in raw || "title_en" in raw || "link_label_en" in raw) {
    return {
      title: (fr && raw.title_fr) || raw.title_en || "",
      subtitle: (fr && raw.subtitle_fr) || raw.subtitle_en || "",
      eyebrow: null,
      image_path: resolveMediaUrl(raw.image_path),
      image_alt: raw.image_alt_en || "",
      cta_primary_label: (fr && raw.link_label_fr) || raw.link_label_en || null,
      cta_primary_url: raw.link_url || null,
      cta_secondary_label: null,
      cta_secondary_url: null,
    };
  }

  return {
    title: raw.title || "",
    subtitle: raw.subtitle || "",
    eyebrow: raw.eyebrow || null,
    image_path: raw.image_path ? resolveMediaUrl(raw.image_path) : null,
    image_alt: raw.image_alt || "",
    cta_primary_label: raw.cta_primary_label || null,
    cta_primary_url: raw.cta_primary_url || null,
    cta_secondary_label: raw.cta_secondary_label || null,
    cta_secondary_url: raw.cta_secondary_url || null,
  };
}

// GUIDE-031-Fix2: season greeting as a ribbon inside the top of the hero (22 Dec → 10 Jan, Kigali time) instead of a
// Christmas slide. While it shows, slides about Christmas / New Year are left out so that picture never stands alone.
const SEASONAL = /christmas|xmas|noheli|no[eë]l|new year|nouvel an|bonne ann[eé]e|umwaka mushya/i;
function season(now = new Date()) {
  const k = new Date(now.toLocaleString("en-US", { timeZone: "Africa/Kigali" }));
  const m = k.getMonth(), d = k.getDate(), y = k.getFullYear();
  if (m === 11 && d >= 22) return { year: y + 1, xmas: true };
  if (m === 0 && d <= 10) return { year: y, xmas: false };
  return null;
}
const SHORT = {
  en: (s) => (s.xmas ? `Merry Christmas & Happy ${s.year}!` : `Happy New Year ${s.year}!`),
  fr: (s) => (s.xmas ? `Joyeux Noël & bonne année ${s.year} !` : `Bonne année ${s.year} !`),
  rw: (s) => (s.xmas ? `Noheli nziza & umwaka mushya ${s.year}!` : `Umwaka mushya muhire ${s.year}!`),
};
const GREET = {
  en: (s) => (s.xmas ? `Merry Christmas & a Happy New Year ${s.year}` : `Happy New Year ${s.year}`) + " from all of us at PSF",
  fr: (s) => (s.xmas ? `Joyeux Noël et bonne année ${s.year}` : `Bonne année ${s.year}`) + " de toute l'équipe de la PSF",
  rw: (s) => (s.xmas ? `Noheli nziza n'umwaka mushya muhire ${s.year}` : `Umwaka mushya muhire ${s.year}`) + " — PSF",
};

export default function Hero({ slides = [] }) {
  const sea = season();
  const kept = sea && Array.isArray(slides) ? slides.filter((s) => !SEASONAL.test(`${s?.title_en || s?.title || ""} ${s?.subtitle_en || ""}`)) : slides;
  const source =
    Array.isArray(kept) && kept.length > 0 ? kept : DEFAULT_SLIDES;
  const { lang } = useI18n();
  const items = source.map((s) => normalizeSlide(s, lang));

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
            alt={slide.image_alt || ""}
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

      {sea && (
        <div className="hero__ribbon" role="note">
          <span className="hero__ribbon-in"><i aria-hidden="true">✦</i>
            <span className="hero__ribbon-long">{(GREET[lang] || GREET.en)(sea)}</span>
            <span className="hero__ribbon-short" aria-hidden="true">{(SHORT[lang] || SHORT.en)(sea)}</span>
            <i aria-hidden="true">✦</i></span>
        </div>
      )}
      <Container className="hero__content">
        <div className="hero__text">
          {slide.eyebrow && (
            <Eyebrow color="rgba(255,255,255,0.9)">{slide.eyebrow}</Eyebrow>
          )}
          {slide.title && <h1 className="hero__title">{slide.title}</h1>}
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
            <Icon name="chevronLeft" size={10} color="#fff" />
          </button>
          <button
            type="button"
            className="hero__nav hero__nav--next"
            aria-label="Next slide"
            onClick={next}
          >
            <Icon name="chevronRight" size={10} color="#fff" />
          </button>
        </>
      )}
    </section>
  );
}
