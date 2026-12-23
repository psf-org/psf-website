"use client";
import { Children, useEffect, useRef, useState } from "react";

// GUIDE-031-Fix2: two top banners in one bar. Morning (06:00–12:59 Kigali) the first leads, afternoon/evening the
// second; then they swap every 12 s while the page is open. Pauses on hover, keyboard focus and touch; respects
// "reduce motion" (no slide, still swaps). Both banners are in the HTML, so nothing loads late.
const EVERY = 12000;
const kigaliHour = () => Number(new Date().toLocaleString("en-GB", { timeZone: "Africa/Kigali", hour: "2-digit", hour12: false }));

export default function AnnRotator({ children, labels = [] }) {
  const slides = Children.toArray(children);
  const [i, setI] = useState(() => (kigaliHour() >= 6 && kigaliHour() < 13 ? 0 : 1) % slides.length);
  const [paused, setPaused] = useState(false);
  const timer = useRef(null);
  useEffect(() => {
    if (paused || slides.length < 2) return undefined;
    timer.current = setTimeout(() => setI((x) => (x + 1) % slides.length), EVERY);
    return () => clearTimeout(timer.current);
  }, [i, paused, slides.length]);
  return (
    <div className="ann-stack ann-rot" data-count={slides.length}
      onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)} onBlurCapture={() => setPaused(false)}
      onTouchStart={() => setPaused(true)} onTouchEnd={() => setTimeout(() => setPaused(false), 4000)}
      aria-roledescription="carousel" aria-label="Announcements">
      <div className="ann-rot__track">
        {slides.map((s, n) => (
          <div key={n} className={`ann-rot__slide${n === i ? " is-on" : n === (i + slides.length - 1) % slides.length ? " is-out" : ""}`}
            aria-hidden={n !== i} inert={n !== i ? true : undefined}>{s}</div>
        ))}
      </div>
      <div className="ann-rot__dots" role="tablist">
        {slides.map((_, n) => (
          <button key={n} type="button" role="tab" aria-selected={n === i} aria-label={labels[n] || `Announcement ${n + 1}`}
            className={n === i ? "is-on" : ""} onClick={() => setI(n)}>
            {n === i && !paused && <span style={{ animationDuration: `${EVERY}ms` }} />}
          </button>
        ))}
      </div>
    </div>
  );
}
