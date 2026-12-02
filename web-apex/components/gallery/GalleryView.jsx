"use client";
// Step 15 (GUIDE-025): gallery page that looks finished with 1 photo or 100.
// Cover (chosen cover, else first photo) + photo count + "View all"; photo grid that adapts to the count;
// full-screen viewer with arrows, keyboard, swipe and a thumbnail strip.
import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import Icon from "@/components/common/Icon";
import "./GalleryView.css";

export default function GalleryView({ photos, cover, title }) {
  const [open, setOpen] = useState(null);
  const n = photos.length;
  const close = useCallback(() => setOpen(null), []);
  const go = useCallback((d) => setOpen((i) => (i === null ? null : (i + d + n) % n)), [n]);
  const touch = useRef(null);
  const strip = useRef(null);

  useEffect(() => {
    if (open === null) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape") close();
      if (e.key === "ArrowLeft") go(-1);
      if (e.key === "ArrowRight") go(1);
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = ""; };
  }, [open, close, go]);

  useEffect(() => {
    if (open === null || !strip.current) return;
    strip.current.querySelector(`[data-i="${open}"]`)?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [open]);

  const coverIdx = Math.max(0, photos.findIndex((p) => p.src === cover));
  const layout = n === 1 ? "one" : n === 2 ? "two" : n <= 4 ? "few" : "many";

  return (
    <>
      {n > 0 && (
        <div className="gv-cover">
          <button type="button" className="gv-cover__img" onClick={() => setOpen(coverIdx)} aria-label="Open the cover photo">
            <Image src={photos[coverIdx].src} alt={photos[coverIdx].alt || title} fill priority
              sizes="(max-width: 900px) 100vw, 1100px" style={{ objectFit: "cover" }} />
          </button>
          <div className="gv-cover__bar">
            <span className="gv-cover__count"><Icon name="image" size={16} /> {n} photo{n === 1 ? "" : "s"}</span>
            <button type="button" className="gv-cover__btn" onClick={() => setOpen(0)}>
              View all <Icon name="arrowRight" size={14} />
            </button>
          </div>
        </div>
      )}

      {n > 1 && (
        <div className={`gv-grid gv-grid--${layout}`}>
          {photos.map((p, i) => (
            <button key={p.id || i} type="button" className="gv-tile" onClick={() => setOpen(i)} aria-label={`Open photo ${i + 1}`}>
              <Image src={p.src} alt={p.alt} fill sizes="(max-width: 640px) 50vw, (max-width: 1100px) 33vw, 360px"
                style={{ objectFit: "cover" }} />
              {p.caption && <span className="gv-tile__cap">{p.caption}</span>}
            </button>
          ))}
        </div>
      )}

      {open !== null && (
        <div className="gv-box" role="dialog" aria-modal="true" aria-label={title} onClick={close}
          onTouchStart={(e) => { touch.current = e.touches[0].clientX; }}
          onTouchEnd={(e) => {
            if (touch.current === null) return;
            const dx = e.changedTouches[0].clientX - touch.current; touch.current = null;
            if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1);
          }}>
          <div className="gv-box__top" onClick={(e) => e.stopPropagation()}>
            <span className="gv-box__title">{title}</span>
            <span className="gv-box__n">{open + 1} / {n}</span>
            <button type="button" className="gv-box__close" onClick={close} aria-label="Close"><Icon name="close" size={22} color="#fff" /></button>
          </div>
          {n > 1 && <button type="button" className="gv-box__nav gv-box__nav--prev" aria-label="Previous"
            onClick={(e) => { e.stopPropagation(); go(-1); }}><Icon name="chevronLeft" size={22} color="#fff" /></button>}
          <figure className="gv-box__stage" onClick={(e) => e.stopPropagation()}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={photos[open].src} alt={photos[open].alt} className="gv-box__img" />
            {photos[open].caption && <figcaption className="gv-box__cap">{photos[open].caption}</figcaption>}
          </figure>
          {n > 1 && <button type="button" className="gv-box__nav gv-box__nav--next" aria-label="Next"
            onClick={(e) => { e.stopPropagation(); go(1); }}><Icon name="chevronRight" size={22} color="#fff" /></button>}
          {n > 1 && (
            <div className="gv-box__strip" ref={strip} onClick={(e) => e.stopPropagation()}>
              {photos.map((p, i) => (
                <button key={p.id || i} type="button" data-i={i} className={`gv-box__thumb${i === open ? " is-on" : ""}`}
                  onClick={() => setOpen(i)} aria-label={`Photo ${i + 1}`}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={p.src} alt="" loading="lazy" />
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </>
  );
}
