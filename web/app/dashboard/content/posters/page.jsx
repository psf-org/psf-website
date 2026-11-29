"use client";

import { useEffect, useMemo, useState } from "react";
import { useApi } from "@/lib/api";
import { downloadPoster, posterAssets, posterSvg, THEMES } from "@/lib/poster-svg";
import { Alert, Loading, useLoad } from "@/components/ui/kit";
import Icon from "@/components/ui/Icon";

const PUBLIC = (process.env.NEXT_PUBLIC_PUBLIC_SITE_URL || "https://psf.org.rw").replace(/\/$/, "");
const BLANK = { slug: "", kicker: "", title: "", subtitle: "", date_text: "", venue: "", contact_text: "", cta_text: "", cta_url: "",
  theme: "green", layout: "bold", image_path: null, event_id: null, is_published: false };
const PRESETS = [
  { label: "Rubavu Beach Expo", data: { slug: "rubavu-beach-expo-2026", kicker: "Western Province · PSF", title: "Rubavu Beach Expo 2026", subtitle: "Trade, tourism and festive shopping on the shores of Lake Kivu, near Serena Hotel.", date_text: "14 Dec 2026 – 3 Jan 2027", venue: "Lake Kivu beach, Rubavu", contact_text: "Bookings: psf.west@gmail.com · 0786 322 200", cta_text: "Book your stand", cta_url: "/events", theme: "night", layout: "bold" } },
  { label: "EAC MSMEs Trade Fair", data: { slug: "eac-msmes-trade-fair-2026", kicker: "East African Community", title: "EAC MSMEs Trade Fair", subtitle: "Advancing Regional Value Chains in Leather and Horticulture.", date_text: "30 Oct – 5 Nov 2026", venue: "Gikondo Expo Ground, Kigali", contact_text: "secretariat@psf.org.rw · 2233", cta_text: "Visit psf.org.rw", cta_url: "/events", theme: "green", layout: "bold" } },
];
const slugify = (s) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 120);

function Preview({ p }) {
  const [assets, setAssets] = useState({ logo: null, image: null });
  useEffect(() => {
    let alive = true;
    posterAssets(p).then((a) => alive && setAssets(a)).catch(() => {});
    return () => {
      alive = false;
    };
  }, [p.image_path]);
  const svg = useMemo(() => posterSvg(p, assets), [p, assets]);
  return <div className="poster-preview" style={{ width: "100%", aspectRatio: "4 / 5", borderRadius: 16, overflow: "hidden", boxShadow: "var(--shadow-lg)" }} dangerouslySetInnerHTML={{ __html: svg.replace("<svg ", '<svg style="width:100%;height:100%;display:block" ') }} />;
}

export default function PosterStudio() {
  const api = useApi();
  const st = useLoad("/api/v1/content/posters");
  const [p, setP] = useState(BLANK);
  const [msg, setMsg] = useState({ ok: "", err: "" });
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setP({ ...p, [k]: e.target.value });

  const upload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const form = new FormData();
    form.append("file", file);
    try {
      const r = await api("/api/v1/content/posters/images", { method: "POST", form });
      setP({ ...p, image_path: r.path });
    } catch (x) {
      setMsg({ ok: "", err: x.message });
    }
  };
  const save = async (publish) => {
    setBusy(true);
    setMsg({ ok: "", err: "" });
    const body = Object.fromEntries(Object.keys(BLANK).map((k) => [k, p[k] ?? BLANK[k]]));
    body.is_published = publish ?? p.is_published;
    try {
      const r = p.poster_id ? await api(`/api/v1/content/posters/${p.poster_id}`, { method: "PUT", body }) : await api("/api/v1/content/posters", { method: "POST", body });
      setP(r);
      setMsg({ ok: r.is_published ? `Published at ${PUBLIC}/posters/${r.slug}` : "Saved as draft.", err: "" });
      st.reload();
    } catch (x) {
      setMsg({ ok: "", err: x.message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="ui-page">
      <header className="ui-head">
        <div>
          <span className="ui-kicker">Website content</span>
          <h1>Poster studio</h1>
          <p>Make event posters in PSF colours. Downloads carry a psf.org.rw watermark; published posters get a public page people can share and download from.</p>
        </div>
        <div className="ui-head__actions">
          {PRESETS.map((x) => <button key={x.label} className="ui-btn ui-btn--ghost" onClick={() => setP({ ...BLANK, ...x.data })}>{x.label}</button>)}
          <button className="ui-btn ui-btn--ghost" onClick={() => setP(BLANK)}><Icon name="plus" /> Blank</button>
        </div>
      </header>
      <div className="ui-split" style={{ gridTemplateColumns: "minmax(0, 1fr) minmax(300px, 460px)" }}>
        <section className="ui-card">
          <div className="ui-form">
            <div className="ui-row">
              <label className="ui-field">Title<input maxLength={120} value={p.title} onChange={(e) => setP({ ...p, title: e.target.value, slug: p.poster_id ? p.slug : slugify(e.target.value) })} /></label>
              <label className="ui-field">Small label on top<input maxLength={80} value={p.kicker} onChange={set("kicker")} placeholder="Western Province · PSF" /></label>
            </div>
            <label className="ui-field">Subtitle<textarea maxLength={240} value={p.subtitle} onChange={set("subtitle")} /></label>
            <div className="ui-row">
              <label className="ui-field">Dates<input maxLength={120} value={p.date_text} onChange={set("date_text")} /></label>
              <label className="ui-field">Venue<input maxLength={160} value={p.venue} onChange={set("venue")} /></label>
            </div>
            <label className="ui-field">Contact line<input maxLength={200} value={p.contact_text} onChange={set("contact_text")} /></label>
            <div className="ui-row">
              <label className="ui-field">Button text<input maxLength={60} value={p.cta_text} onChange={set("cta_text")} /></label>
              <label className="ui-field">Button link <small>https://… or /events</small><input maxLength={300} value={p.cta_url} onChange={set("cta_url")} /></label>
            </div>
            <fieldset className="ui-field" style={{ border: 0 }}>Colours
              <div className="ui-chips">{Object.entries(THEMES).map(([k, t]) => (
                <button type="button" key={k} className="ui-chip" aria-pressed={p.theme === k} onClick={() => setP({ ...p, theme: k })}>
                  <span style={{ display: "inline-block", width: 12, height: 12, borderRadius: 3, background: t.bg1, marginRight: 6, verticalAlign: -1 }} />{k}
                </button>))}
              </div>
            </fieldset>
            <fieldset className="ui-field" style={{ border: 0 }}>Layout
              <div className="ui-chips">{[["bold", "Bold"], ["split", "Photo on top"], ["minimal", "Minimal"]].map(([k, l]) => <button type="button" key={k} className="ui-chip" aria-pressed={p.layout === k} onClick={() => setP({ ...p, layout: k })}>{l}</button>)}</div>
            </fieldset>
            <label className="ui-field">Photo <small>JPG, PNG or WebP</small>
              <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
                <input type="file" accept="image/jpeg,image/png,image/webp" onChange={upload} />
                {p.image_path && <button type="button" className="ui-btn ui-btn--ghost ui-btn--sm" onClick={() => setP({ ...p, image_path: null })}>Remove photo</button>}
              </div>
            </label>
            <label className="ui-field">Public address <small>{PUBLIC}/posters/…</small><input pattern="[a-z0-9]+(-[a-z0-9]+)*" value={p.slug} onChange={set("slug")} /></label>
            <Alert kind="ok">{msg.ok}</Alert>
            <Alert>{msg.err}</Alert>
            <div className="ui-toolbar">
              <button className="ui-btn" disabled={busy || !p.title || !p.slug} onClick={() => save()}><Icon name="check" /> Save</button>
              <button className="ui-btn ui-btn--accent" disabled={busy || !p.title || !p.slug} onClick={() => save(!p.is_published)}>{p.is_published ? "Unpublish" : "Publish"}</button>
              <button className="ui-btn ui-btn--ghost" disabled={!p.title} onClick={() => downloadPoster(p)}><Icon name="download" /> Download PNG</button>
              {p.is_published && <a className="ui-btn ui-btn--ghost" href={`${PUBLIC}/posters/${p.slug}`} target="_blank" rel="noreferrer"><Icon name="external" /> Open public page</a>}
            </div>
          </div>
        </section>
        <div className="ui-page ui-sticky">
          <Preview p={p.title ? p : { ...p, title: "Your event title", subtitle: "A short line about the event", date_text: "Dates", venue: "Venue" }} />
          <p className="ui-muted">1080 × 1350 px, ready for WhatsApp, Instagram, X and LinkedIn. The watermark is added on download.</p>
        </div>
      </div>
      <Loading state={st}>
        {(d) => (
          <section className="ui-card ui-card--flush">
            <div className="ui-table-wrap">
              <table className="ui-table">
                <thead><tr><th>Poster</th><th>Theme</th><th>Status</th><th>Downloads</th><th /></tr></thead>
                <tbody>
                  {d.items.map((x) => (
                    <tr key={x.poster_id}>
                      <td><b>{x.title}</b><div className="ui-muted">{x.date_text}</div></td>
                      <td>{x.theme} · {x.layout}</td>
                      <td><span className={`ui-badge ${x.is_published ? "ui-badge--green" : ""}`}>{x.is_published ? "Published" : "Draft"}</span></td>
                      <td>{x.download_count}</td>
                      <td><button className="ui-btn ui-btn--ghost ui-btn--sm" onClick={() => { setP(x); window.scrollTo({ top: 0, behavior: "smooth" }); }}><Icon name="edit" /> Edit</button></td>
                    </tr>
                  ))}
                  {!d.items.length && <tr><td colSpan={5} className="ui-empty">No posters yet. Start from a preset above.</td></tr>}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </Loading>
    </div>
  );
}
