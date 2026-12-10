"use client";
// New banner (GUIDE-022): everything on one page with a live preview that looks like the public site.
// Choose where it appears, add a picture (upload, drag and drop, or a ready-made Christmas / New Year design),
// write the text and button, set the dates, save. Other languages stay on the edit page.
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth/context";
import { createBanner, updateBanner } from "@/lib/banners/api";
import BannerTemplates from "@/components/forms/BannerTemplates";
import "./banner-form.css";

const PLACES = {
  homepage_hero: { label: "Home page slide", size: "1920 × 800", w: 1920, h: 800, hint: "Big picture at the top of the home page. Up to 3 rotate." },
  site_ad: { label: "Advert band", size: "1600 × 400", w: 1600, h: 400, hint: "Wide strip for sponsors and campaigns. Up to 2 show." },
};
// datetime-local value (Kigali time) → ISO with +02:00
const toIso = (v) => (v ? `${v}:00+02:00` : null);

export default function NewBannerPage() {
  const router = useRouter();
  const { accessToken } = useAuth();
  const [placement, setPlacement] = useState("homepage_hero");
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [dims, setDims] = useState(null);
  const [drag, setDrag] = useState(false);
  const [tpl, setTpl] = useState(false);
  const [f, setF] = useState({ title_en: "", subtitle_en: "", link_label_en: "", link_url: "", image_alt_en: "", starts_at: "", ends_at: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const fileRef = useRef(null);
  const place = PLACES[placement];
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value }));

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  function pick(fileObj, texts) {
    if (!fileObj) return;
    if (!/^image\/(jpeg|png|webp)$/.test(fileObj.type)) { setError("Use a JPEG, PNG or WebP picture."); return; }
    setError(null);
    setFile(fileObj);
    const url = URL.createObjectURL(fileObj);
    setPreview(url);
    const img = new Image();
    img.onload = () => setDims({ w: img.naturalWidth, h: img.naturalHeight });
    img.src = url;
    // a ready-made design already has its text in the picture: no second title on top of it
    if (texts) setF((p) => ({ ...p, title_en: "", subtitle_en: "", image_alt_en: `${texts.title}. ${texts.subtitle}`.slice(0, 200) }));
    setTpl(false);
  }

  const small = dims && (dims.w < place.w * 0.6 || dims.h < place.h * 0.6);
  const ratio = dims ? dims.w / dims.h : null;
  const wantRatio = place.w / place.h;
  const offRatio = ratio && Math.abs(ratio - wantRatio) / wantRatio > 0.25;

  async function submit(e) {
    e.preventDefault();
    if (!file) { setError("Add a picture first (upload one or use a ready-made design)."); return; }
    if (f.link_url && !f.link_label_en) { setError("Give the button a label, e.g. \"Register\"."); return; }
    if (f.starts_at && f.ends_at && f.ends_at <= f.starts_at) { setError("The end date must be after the start date."); return; }
    setBusy(true); setError(null);
    try {
      const created = await createBanner(accessToken, file, { title_en: f.title_en, subtitle_en: f.subtitle_en, placement });
      const extra = {};
      ["link_url", "link_label_en", "image_alt_en"].forEach((k) => { if (f[k].trim()) extra[k] = f[k].trim(); });
      if (f.starts_at) extra.starts_at = toIso(f.starts_at);
      if (f.ends_at) extra.ends_at = toIso(f.ends_at);
      if (Object.keys(extra).length) await updateBanner(accessToken, created.banner_id, extra);
      router.push(`/dashboard/content/banners/${created.banner_id}?created=1`);
    } catch (err) {
      setError(err.body?.detail || err.message);
      setBusy(false);
    }
  }

  return (
    <div className="psf-page bnf">
      <div className="psf-page__header">
        <Link href="/dashboard/content/banners" className="bnf__back">← Banners & adverts</Link>
        <h1 className="psf-page__title">New banner</h1>
        <p className="psf-page__lead">What you see in the preview is what visitors see. Pictures are compressed automatically.</p>
      </div>
      {error && <div className="psf-auth__alert psf-auth__alert--error" role="alert">{error}</div>}

      <form onSubmit={submit} className="bnf__layout">
        <div className="bnf__main">
          <section className="psf-profile__section">
            <h2 className="psf-profile__section-title">1. Where it appears</h2>
            <div className="bnf__places">
              {Object.entries(PLACES).map(([k, p]) => (
                <button key={k} type="button" className={`bnf__place${placement === k ? " is-on" : ""}`} onClick={() => setPlacement(k)} aria-pressed={placement === k}>
                  <span className={`bnf__place-shape bnf__place-shape--${k}`} aria-hidden="true" />
                  <b>{p.label}</b><small>{p.size} px</small><span>{p.hint}</span>
                </button>
              ))}
            </div>
          </section>

          <section className="psf-profile__section">
            <h2 className="psf-profile__section-title">2. Picture</h2>
            {tpl ? (
              <BannerTemplates placement={placement} onUse={pick} onClose={() => setTpl(false)} />
            ) : (
              <>
                <div
                  className={`bnf__drop${drag ? " is-drag" : ""}${preview ? " has-img" : ""}`}
                  style={{ aspectRatio: `${place.w} / ${place.h}` }}
                  role="button" tabIndex={0}
                  onClick={() => fileRef.current?.click()}
                  onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && fileRef.current?.click()}
                  onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
                  onDragLeave={() => setDrag(false)}
                  onDrop={(e) => { e.preventDefault(); setDrag(false); pick(e.dataTransfer.files?.[0]); }}
                >
                  {preview ? <img loading="lazy" decoding="async" src={preview} alt="" /> : (
                    <span className="bnf__drop-empty"><b>Drop a picture here or click to choose</b><small>Best size {place.size} px · JPEG, PNG or WebP · up to 20 MB</small></span>
                  )}
                </div>
                <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => pick(e.target.files?.[0])} />
                <div className="bnf__picbar">
                  <button type="button" className="fabric-button fabric-button--ghost" onClick={() => fileRef.current?.click()}>{file ? "Replace picture" : "Choose picture"}</button>
                  <button type="button" className="fabric-button fabric-button--ghost" onClick={() => setTpl(true)}>✨ Christmas / New Year design</button>
                  {file && <span className="psf-page__note">{file.name} · {(file.size / 1048576).toFixed(1)} MB{dims ? ` · ${dims.w}×${dims.h}` : ""}</span>}
                </div>
                {small && <p className="bnf__warn">This picture is small for this place ({dims.w}×{dims.h}). It will look blurry; use one of at least {Math.round(place.w * 0.6)}×{Math.round(place.h * 0.6)} px.</p>}
                {offRatio && !small && <p className="bnf__warn">The picture's shape differs from the banner's ({place.size}); the edges will be cropped. Check the preview.</p>}
              </>
            )}
          </section>

          <section className="psf-profile__section">
            <h2 className="psf-profile__section-title">3. Text and button</h2>
            <div className="psf-profile__grid">
              <label className="psf-field" style={{ gridColumn: "1 / -1" }}>
                <span className="psf-field__label">Title <small>{f.title_en.length}/80</small></span>
                <input className="psf-field__input" maxLength={80} value={f.title_en} onChange={set("title_en")} placeholder="e.g. Rwanda International Trade Fair 2026" />
              </label>
              <label className="psf-field" style={{ gridColumn: "1 / -1" }}>
                <span className="psf-field__label">Subtitle <small>{f.subtitle_en.length}/160</small></span>
                <input className="psf-field__input" maxLength={160} value={f.subtitle_en} onChange={set("subtitle_en")} placeholder="One short line: dates, place, why it matters" />
              </label>
              <label className="psf-field">
                <span className="psf-field__label">Button label</span>
                <input className="psf-field__input" maxLength={40} value={f.link_label_en} onChange={set("link_label_en")} placeholder="Register · Learn more" />
              </label>
              <label className="psf-field">
                <span className="psf-field__label">Button link</span>
                <input className="psf-field__input" value={f.link_url} onChange={set("link_url")} placeholder="/events/ritf-2026 or https://…" />
              </label>
              <label className="psf-field" style={{ gridColumn: "1 / -1" }}>
                <span className="psf-field__label">Picture description (for screen readers and Google)</span>
                <input className="psf-field__input" maxLength={200} value={f.image_alt_en} onChange={set("image_alt_en")} placeholder="Visitors at the PSF stand during the Expo" />
              </label>
            </div>
          </section>

          <section className="psf-profile__section">
            <h2 className="psf-profile__section-title">4. When it shows</h2>
            <div className="psf-profile__grid">
              <label className="psf-field"><span className="psf-field__label">From (Kigali time)</span>
                <input type="datetime-local" className="psf-field__input" value={f.starts_at} onChange={set("starts_at")} /></label>
              <label className="psf-field"><span className="psf-field__label">Until</span>
                <input type="datetime-local" className="psf-field__input" value={f.ends_at} onChange={set("ends_at")} /></label>
            </div>
            <p className="psf-page__note">Leave both empty to show it until you switch it off. Christmas: until 26 December; New Year: until 10 January.</p>
          </section>

          <div className="psf-profile__actions">
            <Link href="/dashboard/content/banners" className="fabric-button fabric-button--ghost">Cancel</Link>
            <button type="submit" className="psf-auth__submit" disabled={busy} style={{ maxWidth: 220 }}>{busy ? "Saving…" : "Save banner"}</button>
          </div>
        </div>

        <aside className="bnf__side">
          <div className="bnf__sticky">
            <p className="bnf__side-label">Live preview · {place.label}</p>
            {placement === "homepage_hero" ? (
              <div className="bnf__hero" style={{ backgroundImage: preview ? `url(${preview})` : undefined }}>
                <div className="bnf__hero-shade" />
                <div className="bnf__hero-text">
                  {f.title_en ? <h3>{f.title_en}</h3> : !preview && <h3 className="is-ghost">Your title</h3>}
                  {(f.subtitle_en || (!f.title_en && !preview)) && <p>{f.subtitle_en || "A short subtitle line"}</p>}
                  {f.link_label_en && <span className="bnf__hero-btn">{f.link_label_en} →</span>}
                </div>
              </div>
            ) : (
              <div className="bnf__ad" style={{ backgroundImage: preview ? `url(${preview})` : undefined }}>{!preview && <span>Advert picture</span>}</div>
            )}
            <ul className="bnf__checks">
              <li className={file ? "ok" : ""}>Picture added</li>
              <li className={f.title_en || f.image_alt_en ? "ok" : ""}>Title written (or in the picture)</li>
              <li className={!f.link_url || f.link_label_en ? "ok" : ""}>Button has a label</li>
              <li className={f.image_alt_en ? "ok" : ""}>Picture described</li>
            </ul>
          </div>
        </aside>
      </form>
    </div>
  );
}
