"use client";

import { useState, useEffect, useCallback } from "react";
import Image from "next/image";
import Icon from "@/components/common/Icon";
import "./GalleryLightbox.css";

export default function GalleryLightbox({ photos }) {
  const [open, setOpen] = useState(null); // index or null

  const close = useCallback(() => setOpen(null), []);
  const prev = useCallback(
    () =>
      setOpen((i) =>
        i === null ? null : (i - 1 + photos.length) % photos.length,
      ),
    [photos.length],
  );
  const next = useCallback(
    () => setOpen((i) => (i === null ? null : (i + 1) % photos.length)),
    [photos.length],
  );

  useEffect(() => {
    function onKey(e) {
      if (open === null) return;
      if (e.key === "Escape") close();
      if (e.key === "ArrowLeft") prev();
      if (e.key === "ArrowRight") next();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, close, prev, next]);

  useEffect(() => {
    document.body.style.overflow = open !== null ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <>
      <div className="glb-grid">
        {photos.map((p, i) => (
          <button
            key={p.id || i}
            type="button"
            className="glb-thumb"
            onClick={() => setOpen(i)}
            aria-label={`Open photo ${i + 1}`}
          >
            <Image
              src={p.src}
              alt={p.alt}
              fill
              sizes="(max-width: 640px) 50vw, (max-width: 1100px) 33vw, 25vw"
              style={{ objectFit: "cover" }}
            />
            {p.caption && (
              <span className="glb-thumb__caption">{p.caption}</span>
            )}
          </button>
        ))}
      </div>

      {open !== null && (
        <div className="glb-lightbox" onClick={close}>
          <button className="glb-close" onClick={close} aria-label="Close">
            <Icon name="close" size={28} color="#fff" />
          </button>
          <button
            className="glb-nav glb-nav--prev"
            onClick={(e) => {
              e.stopPropagation();
              prev();
            }}
            aria-label="Previous"
          >
            <Icon name="chevronLeft" size={32} color="#fff" />
          </button>

          <div className="glb-stage" onClick={(e) => e.stopPropagation()}>
            <img
              src={photos[open].src}
              alt={photos[open].alt}
              className="glb-full"
            />
            {photos[open].caption && (
              <div className="glb-caption">{photos[open].caption}</div>
            )}
            <div className="glb-counter">
              {open + 1} / {photos.length}
            </div>
          </div>

          <button
            className="glb-nav glb-nav--next"
            onClick={(e) => {
              e.stopPropagation();
              next();
            }}
            aria-label="Next"
          >
            <Icon name="chevronRight" size={32} color="#fff" />
          </button>
        </div>
      )}
    </>
  );
}
