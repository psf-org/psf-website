"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useI18n } from "@/lib/i18n-context";
import { api } from "@/lib/api";
import "./Reels.css";

// GUIDE-031-Fix2: highlights as a strip of tall 9:16 cards (chosen layout "Reels strip").
// Fast by design: only the small poster pictures load, lazily, when the strip comes near the screen; a video file is
// fetched only when someone taps play (or hovers on a fast connection, muted preview). Social posts open on the
// platform in a new tab. 3 cards on a computer with ‹ › arrows, swipe on a phone.
export const PLATFORM = {
  psf: { label: "PSF", color: "#047857" },
  instagram: { label: "Instagram", color: "#d62976" },
  tiktok: { label: "TikTok", color: "#111827" },
  youtube: { label: "YouTube", color: "#dc2626" },
  x: { label: "X", color: "#0f172a" },
  facebook: { label: "Facebook", color: "#1d4ed8" },
  whatsapp: { label: "WhatsApp", color: "#16a34a" },
  linkedin: { label: "LinkedIn", color: "#0a66c2" },
};
const T = {
  en: { poster: "Poster", view: "Open · share", learn: "Learn more", sharePic: "Share picture", download: "Download", status: "Share it to your WhatsApp status", watch: "Watch", open: "Open on", trending: "Trending", more: "See all highlights", follow: "Follow PSF", wa: "Join our WhatsApp channel", prev: "Previous", next: "Next", close: "Close" },
  fr: { poster: "Affiche", view: "Ouvrir · partager", learn: "En savoir plus", sharePic: "Partager l'image", download: "Télécharger", status: "Partagez-la sur votre statut WhatsApp", watch: "Regarder", open: "Voir sur", trending: "Tendance", more: "Voir tous les temps forts", follow: "Suivre la PSF", wa: "Rejoindre notre chaîne WhatsApp", prev: "Précédent", next: "Suivant", close: "Fermer" },
};
const fastNet = () => {
  try {
    const c = navigator.connection;
    return !c || (!c.saveData && !/(^|-)2g|3g/.test(c.effectiveType || ""));
  } catch { return false; }
};
const seen = (id) => {
  try {
    const k = "psf-hl-seen";
    const s = new Set(JSON.parse(sessionStorage.getItem(k) || "[]"));
    if (s.has(id)) return true;
    s.add(id); sessionStorage.setItem(k, JSON.stringify([...s].slice(-100)));
  } catch { /* private mode: count anyway */ }
  return false;
};
const mm = (s) => (s ? `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}` : "");

export function ReelCard({ it, lang, onPlay, eager = false }) {
  const t = T[lang];
  const title = (lang === "fr" && it.title_fr) || it.title_en;
  const p = PLATFORM[it.platform] || PLATFORM.psf;
  const vid = useRef(null);
  const [hover, setHover] = useState(false);
  const poster = it.poster_path || null;
  const media = (
    <>
      {poster ? <img src={poster} alt="" loading={eager ? "eager" : "lazy"} decoding="async" width="360" height="640" className="reel__poster" />
        : <span className="reel__noimg" style={{ background: `linear-gradient(160deg, ${p.color}, #0f172a)` }}><b>{p.label}</b></span>}
      {hover && it.kind === "video" && it.video_path && (
        <video ref={vid} className="reel__preview" src={it.video_path} muted playsInline autoPlay loop preload="none" aria-hidden="true" />
      )}
      <span className="reel__shade" />
      <span className="reel__badge" style={{ background: p.color }}>{it.kind === "video" ? "PSF" : it.kind === "poster" ? t.poster : p.label}</span>
      {it.is_trending && <span className="reel__trend">🔥 {t.trending}</span>}
      {it.kind !== "poster" && <span className="reel__play" aria-hidden="true">{it.kind === "video" ? "▶" : "↗"}</span>}
      <span className="reel__meta">
        <b className="reel__title">{title}</b>
        {it.kind === "video" && it.duration_s ? <small>{mm(it.duration_s)}</small>
          : it.kind === "poster" ? <small>{t.view}</small>
          : it.kind !== "video" ? <small>{t.open} {p.label}</small> : null}
      </span>
    </>
  );
  if (it.kind === "poster") {
    return <button type="button" className="reel reel--poster" aria-label={title} onClick={() => onPlay?.(it)}>{media}</button>;
  }
  if (it.kind !== "video") {
    return (
      <a className="reel" href={it.source_url} target="_blank" rel="noopener noreferrer" aria-label={`${title} — ${t.open} ${p.label}`}
        onClick={() => { if (!seen(it.highlight_id)) api.highlightView(it.highlight_id); }}>{media}</a>
    );
  }
  return (
    <button type="button" className="reel" aria-label={`${t.watch}: ${title}`} onClick={() => onPlay?.(it)}
      onMouseEnter={() => { if (fastNet() && window.matchMedia("(hover: hover)").matches) setHover(true); }}
      onMouseLeave={() => setHover(false)}>{media}</button>
  );
}

export function Player({ list, start, lang, onClose }) {
  const t = T[lang];
  const vids = list.filter((x) => x.kind === "video");
  const [i, setI] = useState(Math.max(0, vids.findIndex((x) => x.highlight_id === start?.highlight_id)));
  const it = vids[i];
  const box = useRef(null);
  const go = useCallback((d) => setI((x) => (x + d + vids.length) % vids.length), [vids.length]);
  useEffect(() => {
    const k = (e) => { if (e.key === "Escape") onClose(); if (e.key === "ArrowRight" || e.key === "ArrowDown") go(1); if (e.key === "ArrowLeft" || e.key === "ArrowUp") go(-1); };
    window.addEventListener("keydown", k);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    box.current?.focus();
    return () => { window.removeEventListener("keydown", k); document.body.style.overflow = prev; };
  }, [go, onClose]);
  useEffect(() => { if (it && !seen(it.highlight_id)) api.highlightView(it.highlight_id); }, [it]);
  const y0 = useRef(null);
  if (!it) return null;
  const title = (lang === "fr" && it.title_fr) || it.title_en;
  const cap = (lang === "fr" && it.caption_fr) || it.caption_en;
  return (
    <div className="reelp" role="dialog" aria-modal="true" aria-label={title} onClick={onClose}>
      <div className="reelp__box" ref={box} tabIndex={-1} onClick={(e) => e.stopPropagation()}
        onTouchStart={(e) => { y0.current = e.touches[0].clientY; }}
        onTouchEnd={(e) => { const d = (y0.current ?? 0) - e.changedTouches[0].clientY; if (Math.abs(d) > 60) go(d > 0 ? 1 : -1); }}>
        <video key={it.highlight_id} className="reelp__video" src={it.video_path} poster={it.poster_path || undefined}
          controls autoPlay playsInline preload="auto" onEnded={() => vids.length > 1 && go(1)} />
        <div className="reelp__info"><b>{title}</b>{cap && <p>{cap}</p>}</div>
        <button type="button" className="reelp__x" onClick={onClose} aria-label={t.close}>✕</button>
        {vids.length > 1 && <>
          <button type="button" className="reelp__nav reelp__nav--prev" onClick={() => go(-1)} aria-label={t.prev}>‹</button>
          <button type="button" className="reelp__nav reelp__nav--next" onClick={() => go(1)} aria-label={t.next}>›</button>
        </>}
      </div>
    </div>
  );
}

// GUIDE-031-Fix3: a picture poster, big, with "Learn more" and share to WhatsApp status (the picture itself).
export function PosterView({ it, lang, onClose }) {
  const t = T[lang];
  const title = (lang === "fr" && it.title_fr) || it.title_en;
  const cap = (lang === "fr" && it.caption_fr) || it.caption_en;
  const [canShare, setCanShare] = useState(false);
  useEffect(() => {
    if (!seen(it.highlight_id)) api.highlightView(it.highlight_id);
    try { setCanShare(!!navigator.canShare && navigator.canShare({ files: [new File([""], "x.png", { type: "image/png" })] })); } catch { /* old browser */ }
    const k = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    const prev = document.body.style.overflow; document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", k); document.body.style.overflow = prev; };
  }, [it, onClose]);
  const name = `psf-${(it.title_en || "poster").toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 40)}`;
  async function share() {
    try {
      const b = await (await fetch(it.poster_path)).blob();
      const ext = (b.type.split("/")[1] || "webp").replace("jpeg", "jpg");
      const link = it.link_url ? new URL(it.link_url, window.location.origin).href : window.location.origin;
      await navigator.share({ files: [new File([b], `${name}.${ext}`, { type: b.type })], title, text: `${title} 👉 ${link}` });
    } catch { /* cancelled */ }
  }
  const ext = /^https?:/.test(it.link_url || "");
  return (
    <div className="reelp" role="dialog" aria-modal="true" aria-label={title} onClick={onClose}>
      <div className="reelp__poster" onClick={(e) => e.stopPropagation()}>
        <img src={it.poster_path} alt={title} />
        <div className="reelp__bar">
          <div><b>{title}</b>{cap && <p>{cap}</p>}</div>
          <div className="reelp__btns">
            {it.link_url && <a className="reelp__go" href={it.link_url} target={ext ? "_blank" : undefined} rel={ext ? "noopener noreferrer" : undefined}>{t.learn} →</a>}
            {canShare && <button type="button" className="reelp__wa" onClick={share} title={t.status}>{t.sharePic}</button>}
            <a className="reelp__dl" href={it.poster_path} download={`${name}.${(it.poster_path || "").split(".").pop()}`}>{t.download}</a>
          </div>
        </div>
        <button type="button" className="reelp__x" onClick={onClose} aria-label={t.close}>✕</button>
      </div>
    </div>
  );
}

export function Viewer({ list, start, lang, onClose }) {
  return start?.kind === "poster" ? <PosterView it={start} lang={lang} onClose={onClose} />
    : <Player list={list} start={start} lang={lang} onClose={onClose} />;
}

export function SocialRow({ socials = {}, lang }) {
  const t = T[lang];
  const order = ["instagram", "tiktok", "x", "youtube", "facebook", "linkedin"];
  const links = order.filter((k) => socials[k]);
  if (!links.length && !socials.whatsapp) return null;
  return (
    <div className="reels__socials">
      {links.map((k) => (
        <a key={k} href={socials[k]} target="_blank" rel="noopener noreferrer" style={{ "--c": PLATFORM[k].color }}>{PLATFORM[k].label}</a>
      ))}
      {socials.whatsapp && <a className="reels__wa" href={socials.whatsapp} target="_blank" rel="noopener noreferrer">💬 {t.wa}</a>}
    </div>
  );
}

export default function Reels({ items = [], socials = {}, title, subtitle, showMore = true }) {
  const { lang: L } = useI18n();
  const lang = L === "fr" ? "fr" : "en";
  const t = T[lang];
  const track = useRef(null);
  const root = useRef(null);
  const [near, setNear] = useState(false);       // render the cards only when the strip is close to the screen
  const [edge, setEdge] = useState({ start: true, end: false });
  const [playing, setPlaying] = useState(null);
  useEffect(() => {
    if (!root.current) return undefined;
    if (!("IntersectionObserver" in window)) { setNear(true); return undefined; }
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setNear(true); io.disconnect(); } }, { rootMargin: "400px 0px" });
    io.observe(root.current);
    return () => io.disconnect();
  }, []);
  const onScroll = () => {
    const el = track.current;
    if (el) setEdge({ start: el.scrollLeft < 8, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 8 });
  };
  useEffect(onScroll, [near, items.length]);
  const page = (d) => { const el = track.current; if (el) el.scrollBy({ left: d * el.clientWidth * 0.9, behavior: "smooth" }); };
  if (!items.length && !Object.keys(socials).length) return null;
  return (
    <div className="reels" ref={root}>
      <div className="reels__head">
        <div>
          <span className="reels__kick">{lang === "fr" ? "Reels · vidéos · réseaux" : "Reels · videos · socials"}</span>
          <h2 className="reels__h">{title || (lang === "fr" ? "Les temps forts de la PSF" : "Highlights from PSF")}</h2>
          <p className="reels__sub">{subtitle || (lang === "fr" ? "Ce qui se passe en ce moment : expos, forums, défis et coulisses." : "What is happening right now: expos, forums, challenges and behind the scenes.")}</p>
        </div>
        {items.length > 3 && (
          <div className="reels__arrows">
            <button type="button" onClick={() => page(-1)} disabled={edge.start} aria-label={t.prev}>«</button>
            <button type="button" onClick={() => page(1)} disabled={edge.end} aria-label={t.next}>»</button>
          </div>
        )}
      </div>
      {items.length > 0 && (
        <div className="reels__track" ref={track} onScroll={onScroll}>
          {near ? items.map((it) => <ReelCard key={it.highlight_id} it={it} lang={lang} onPlay={setPlaying} />)
            : items.slice(0, 3).map((it) => <span key={it.highlight_id} className="reel reel--ghost" />)}
        </div>
      )}
      <div className="reels__foot">
        <SocialRow socials={socials} lang={lang} />
        {showMore && items.length > 0 && <Link className="reels__more" href="/highlights">{t.more} →</Link>}
      </div>
      {playing && <Viewer list={items} start={playing} lang={lang} onClose={() => setPlaying(null)} />}
    </div>
  );
}
