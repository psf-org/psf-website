"use client";
import { useMemo, useState } from "react";
import { useI18n } from "@/lib/i18n-context";
import { api } from "@/lib/api";
import { PLATFORM, Viewer, ReelCard, SocialRow } from "./Reels";
import "./Reels.css";

// GUIDE-031-Fix2: /highlights — every highlight as a wall of 9:16 cards, filter by source, "load more" in steps of 12
// so a phone never downloads the whole wall at once.
const STEP = 12;
export default function HighlightsWall({ items: first = [], total = 0, socials = {} }) {
  const { lang: L } = useI18n();
  const lang = L === "fr" ? "fr" : "en";
  const [items, setItems] = useState(first);
  const [shown, setShown] = useState(STEP);
  const [busy, setBusy] = useState(false);
  const [f, setF] = useState("all");
  const [playing, setPlaying] = useState(null);
  const kinds = useMemo(() => ["all", ...new Set(items.map((i) => (i.kind === "video" ? "psf" : i.kind === "poster" ? "poster" : i.platform)))], [items]);
  const list = items.filter((i) => f === "all" || (f === "psf" ? i.kind === "video" : f === "poster" ? i.kind === "poster" : i.kind === "social" && i.platform === f));
  const more = async () => {
    if (shown < list.length) { setShown((n) => n + STEP); return; }
    if (items.length >= total) return;
    setBusy(true);
    try { const r = await api.highlights({ limit: 24, offset: items.length }); setItems((x) => [...x, ...(r.items || [])]); setShown((n) => n + STEP); }
    finally { setBusy(false); }
  };
  const label = (k) => (k === "all" ? (lang === "fr" ? "Tout" : "All") : k === "psf" ? (lang === "fr" ? "Vidéos PSF" : "PSF videos") : k === "poster" ? (lang === "fr" ? "Affiches" : "Posters") : PLATFORM[k]?.label || k);
  return (
    <div className="hwall">
      <div className="hwall__bar">
        <div className="hwall__filters" role="tablist">
          {kinds.map((k) => <button key={k} type="button" role="tab" aria-selected={f === k} className={f === k ? "is-on" : ""} onClick={() => { setF(k); setShown(STEP); }}>{label(k)}</button>)}
        </div>
        <SocialRow socials={socials} lang={lang} />
      </div>
      {list.length === 0 ? (
        <p className="hwall__empty">{lang === "fr" ? "Les premiers temps forts arrivent bientôt. Suivez-nous en attendant !" : "The first highlights are coming soon. Follow us in the meantime!"}</p>
      ) : (
        <div className="hwall__grid">
          {list.slice(0, shown).map((it, n) => <ReelCard key={it.highlight_id} it={it} lang={lang} onPlay={setPlaying} eager={n < 4} />)}
        </div>
      )}
      {(shown < list.length || (f === "all" && items.length < total)) && (
        <button type="button" className="hwall__more" onClick={more} disabled={busy}>{busy ? "…" : lang === "fr" ? "Voir plus" : "Load more"}</button>
      )}
      {playing && <Viewer list={list} start={playing} lang={lang} onClose={() => setPlaying(null)} />}
    </div>
  );
}
