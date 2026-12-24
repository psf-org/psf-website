"use client";
// GUIDE-031-Fix2: Highlights (reels) for the home page strip and /highlights.
//  · Upload a short video straight from your phone (≤ 250 MB; the first 60 s are kept). The server makes a light
//    720p copy and a cover picture; pick a look (original, brighter, cleaner, black & white).
//  · Or add a link to a PSF post on Instagram, TikTok, YouTube, X, Facebook or the WhatsApp channel.
//  · Publish, mark "trending" (goes first), order, change the cover, delete. Social links (incl. WhatsApp) below.
import { useCallback, useEffect, useRef, useState } from "react";
import { useApi } from "@/lib/api";
import { useAuth } from "@/lib/auth/context";

const LOOKS = [["original", "Original"], ["bright", "Brighter"], ["clean", "Cleaner"], ["bw", "Black & white"]];
const PLATFORMS = [["instagram", "Instagram"], ["tiktok", "TikTok"], ["youtube", "YouTube"], ["x", "X (Twitter)"], ["facebook", "Facebook"], ["whatsapp", "WhatsApp"]];
const SOCIAL = [["instagram", "Instagram"], ["tiktok", "TikTok"], ["x", "X (Twitter)"], ["youtube", "YouTube"], ["facebook", "Facebook"], ["linkedin", "LinkedIn"], ["whatsapp", "WhatsApp channel"]];
// GUIDE-031-Fix3: preview of each look in the browser before uploading (close to what the server makes)
const LOOK_CSS = { original: "none", bright: "brightness(1.08) contrast(1.06) saturate(1.12)", clean: "contrast(1.05) saturate(1.06)", bw: "grayscale(1) contrast(1.08)" };
const mb = (b) => (b ? `${(b / 1048576).toFixed(b > 10485760 ? 0 : 1)} MB` : "");

function upload(token, form, onProgress) {
  return new Promise((resolve, reject) => {
    const x = new XMLHttpRequest();
    x.open("POST", "/api/v1/content/highlights/upload");
    x.setRequestHeader("Authorization", `Bearer ${token}`);
    x.withCredentials = true;
    x.upload.onprogress = (e) => e.lengthComputable && onProgress(Math.round((e.loaded / e.total) * 100));
    x.onload = () => {
      let d = {};
      try { d = JSON.parse(x.responseText); } catch { /* not JSON */ }
      if (x.status >= 200 && x.status < 300) resolve(d);
      else reject(new Error(typeof d.detail === "string" ? d.detail : x.status === 413 ? "The video is larger than 500 MB." : `Upload failed (${x.status})`));
    };
    x.onerror = () => reject(new Error("The connection dropped. Try again on Wi-Fi."));
    x.send(form);
  });
}

export default function HighlightsAdmin() {
  const api = useApi();
  const { accessToken } = useAuth();
  const [items, setItems] = useState(null);
  const [err, setErr] = useState(null);
  const [msg, setMsg] = useState(null);
  const [v, setV] = useState({ title_en: "", title_fr: "", caption_en: "", look: "original", file: null });
  const [pct, setPct] = useState(null);
  const [s, setS] = useState({ platform: "instagram", source_url: "", title_en: "", title_fr: "" });
  const [socials, setSocials] = useState(null);
  const fileRef = useRef(null);
  const [preview, setPreview] = useState(null);       // local object URL of the chosen video (nothing uploaded yet)
  useEffect(() => {
    if (!v.file) { setPreview(null); return undefined; }
    const u = URL.createObjectURL(v.file); setPreview(u);
    return () => URL.revokeObjectURL(u);
  }, [v.file]);
  const [pz, setPz] = useState({ title_en: "", title_fr: "", link_url: "", file: null });
  const pzRef = useRef(null);
  async function sendPoster(e) {
    e.preventDefault();
    setErr(null); setMsg(null);
    if (!pz.file) return;
    const fd = new FormData();
    fd.append("file", pz.file);
    ["title_en", "title_fr", "link_url"].forEach((k) => pz[k] && fd.append(k, pz[k].trim()));
    try {
      await api("/api/v1/content/highlights/poster-upload", { method: "POST", form: fd });
      setMsg("Poster added as a draft: publish it below.");
      setPz({ title_en: "", title_fr: "", link_url: "", file: null });
      if (pzRef.current) pzRef.current.value = "";
      load();
    } catch (x) { setErr(x.message); }
  }

  const load = useCallback(() => api("/api/v1/content/highlights").then((r) => setItems(r.items)).catch((e) => setErr(e.message)), [api]);
  useEffect(() => { load(); api("/api/v1/content/highlights/socials").then(setSocials).catch(() => {}); }, [load, api]);
  // refresh while a video is being prepared
  useEffect(() => {
    if (!items?.some((i) => i.processing === "processing")) return undefined;
    const t = setTimeout(load, 5000);
    return () => clearTimeout(t);
  }, [items, load]);

  async function sendVideo(e) {
    e.preventDefault();
    setErr(null); setMsg(null);
    if (!v.file) return;
    if (v.file.size > 500 * 1048576) { setErr("The video is larger than 500 MB."); return; }
    const fd = new FormData();
    fd.append("file", v.file);
    ["title_en", "title_fr", "caption_en", "look"].forEach((k) => v[k] && fd.append(k, v[k]));
    try {
      setPct(0);
      const r = await upload(accessToken, fd, setPct);
      setMsg(r.message);
      setV({ title_en: "", title_fr: "", caption_en: "", look: "original", file: null });
      if (fileRef.current) fileRef.current.value = "";
      load();
    } catch (x) { setErr(x.message); } finally { setPct(null); }
  }
  async function addSocial(e) {
    e.preventDefault();
    setErr(null); setMsg(null);
    try { await api("/api/v1/content/highlights", { method: "POST", body: { ...s, title_fr: s.title_fr || null } }); setS({ ...s, source_url: "", title_en: "", title_fr: "" }); setMsg("Link added as a draft: publish it below."); load(); }
    catch (x) { setErr(x.message); }
  }
  async function patch(id, body) {
    setErr(null);
    try { await api(`/api/v1/content/highlights/${id}`, { method: "PATCH", body }); load(); } catch (x) { setErr(x.message); }
  }
  async function del(id) {
    if (!confirm("Delete this highlight? The video file is removed from the site.")) return;
    try { await api(`/api/v1/content/highlights/${id}`, { method: "DELETE" }); load(); } catch (x) { setErr(x.message); }
  }
  async function poster(id, file) {
    if (!file) return;
    const fd = new FormData(); fd.append("file", file);
    try { await api(`/api/v1/content/highlights/${id}/poster`, { method: "POST", form: fd }); load(); } catch (x) { setErr(x.message); }
  }
  async function saveSocials(e) {
    e.preventDefault();
    setErr(null);
    try { setSocials(await api("/api/v1/content/highlights/socials", { method: "PUT", body: socials })); setMsg("Social links saved."); }
    catch (x) { setErr(x.message); }
  }

  return (
    <div className="psf-page hla">
      <div className="psf-page__header">
        <h1 className="psf-page__title">Highlights (reels)</h1>
        <p className="psf-page__lead">Short videos and social posts for the home page strip and the Highlights page. Trending items show first; only published items are public.</p>
      </div>
      {err && <div className="psf-auth__alert psf-auth__alert--error">{err}</div>}
      {msg && <div className="psf-auth__alert psf-auth__alert--success">{msg}</div>}

      <div className="hla__forms">
        <form className="hla__card" onSubmit={sendVideo}>
          <h2>Upload a video</h2>
          <p className="hla__hint">From your phone or computer · MP4, MOV, WebM · up to 500 MB · the first 60 seconds are kept. The server makes a light 720p copy (usually 3–10 MB) that still looks sharp; the big original is not kept.</p>
          <input ref={fileRef} type="file" accept="video/*" className="fabric-input" onChange={(e) => setV({ ...v, file: e.target.files?.[0] || null })} required />
          {v.file && <small className="hla__hint">{v.file.name} · {mb(v.file.size)}</small>}
          <input className="fabric-input" required minLength={2} maxLength={140} placeholder="Title (English), e.g. Rubavu Beach Expo, day 3" value={v.title_en} onChange={(e) => setV({ ...v, title_en: e.target.value })} />
          <input className="fabric-input" maxLength={140} placeholder="Titre en français (facultatif)" value={v.title_fr} onChange={(e) => setV({ ...v, title_fr: e.target.value })} />
          <input className="fabric-input" maxLength={400} placeholder="Caption (optional)" value={v.caption_en} onChange={(e) => setV({ ...v, caption_en: e.target.value })} />
          <div className="hla__looks" role="radiogroup" aria-label="Look">
            {LOOKS.map(([k, l]) => <button type="button" key={k} role="radio" aria-checked={v.look === k} className={v.look === k ? "is-on" : ""} onClick={() => setV({ ...v, look: k })}>{l}</button>)}
          </div>
          {preview && (
            <div className="hla__pv">
              <video src={preview} muted playsInline autoPlay loop controls style={{ filter: LOOK_CSS[v.look] }} />
              <small className="hla__hint">Preview of “{LOOKS.find(([k]) => k === v.look)?.[1]}”. Pick a look above; the preview changes at once.</small>
            </div>
          )}
          {pct !== null && <div className="hla__bar"><span style={{ width: `${pct}%` }} /><b>{pct < 100 ? `Uploading ${pct}%` : "Checking the video…"}</b></div>}
          <button className="fabric-button fabric-button--primary" disabled={pct !== null || !v.file}>Upload</button>
        </form>

        <form className="hla__card" onSubmit={addSocial}>
          <h2>Add a social post</h2>
          <p className="hla__hint">Paste the link of a PSF post or video. Visitors open it on the platform; nothing heavy loads on our site.</p>
          <select className="fabric-input" value={s.platform} onChange={(e) => setS({ ...s, platform: e.target.value })}>
            {PLATFORMS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
          <input className="fabric-input" required type="url" placeholder="https://…" value={s.source_url} onChange={(e) => setS({ ...s, source_url: e.target.value })} />
          <input className="fabric-input" required minLength={2} maxLength={140} placeholder="Title (English)" value={s.title_en} onChange={(e) => setS({ ...s, title_en: e.target.value })} />
          <input className="fabric-input" maxLength={140} placeholder="Titre en français (facultatif)" value={s.title_fr} onChange={(e) => setS({ ...s, title_fr: e.target.value })} />
          <button className="fabric-button fabric-button--secondary">Add link</button>
          <p className="hla__hint">Tip: add a cover picture to it afterwards (it looks much better in the strip).</p>
        </form>

        <form className="hla__card" onSubmit={sendPoster}>
          <h2>Add a picture poster</h2>
          <p className="hla__hint">A portrait picture (best 1080 × 1920, like a WhatsApp status): this week's event, a launch such as Quitus online… Visitors open it big, share it to their status, or tap “Learn more”.</p>
          <input ref={pzRef} type="file" accept="image/jpeg,image/png,image/webp" className="fabric-input" required onChange={(e) => setPz({ ...pz, file: e.target.files?.[0] || null })} />
          <input className="fabric-input" required minLength={2} maxLength={140} placeholder="Title (English), e.g. Quitus Fiscal is now online" value={pz.title_en} onChange={(e) => setPz({ ...pz, title_en: e.target.value })} />
          <input className="fabric-input" maxLength={140} placeholder="Titre en français (facultatif)" value={pz.title_fr} onChange={(e) => setPz({ ...pz, title_fr: e.target.value })} />
          <input className="fabric-input" maxLength={500} placeholder="Learn more link (optional): /services/recommendation or https://…" value={pz.link_url} onChange={(e) => setPz({ ...pz, link_url: e.target.value })} />
          <button className="fabric-button fabric-button--secondary" disabled={!pz.file}>Add poster</button>
        </form>
      </div>

      {!items && <p>Loading…</p>}
      {items && items.length === 0 && <p className="psf-page__note">No highlights yet.</p>}
      <div className="hla__grid">
        {items?.map((it) => (
          <article key={it.highlight_id} className={`hla__item hla__item--${it.status}`}>
            <div className="hla__thumb">
              {it.poster_path ? <img src={it.poster_path} alt="" loading="lazy" /> : <span>{it.kind === "video" ? "Video" : it.platform}</span>}
              {it.processing === "processing" && <em className="hla__proc">Preparing…</em>}
              {it.processing === "failed" && <em className="hla__proc hla__proc--bad">Failed</em>}
              <label className="hla__cover">Cover<input type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => poster(it.highlight_id, e.target.files?.[0])} /></label>
            </div>
            <div className="hla__body">
              <input className="fabric-input" defaultValue={it.title_en} maxLength={140} onBlur={(e) => e.target.value.trim().length >= 2 && e.target.value !== it.title_en && patch(it.highlight_id, { title_en: e.target.value })} aria-label="Title" />
              <input className="fabric-input" defaultValue={it.link_url || ""} maxLength={500} placeholder="Learn more link (optional): /page or https://…"
                onBlur={(e) => (e.target.value.trim() || null) !== (it.link_url || null) && patch(it.highlight_id, { link_url: e.target.value.trim() || null })} aria-label="Learn more link" />
              <small>{it.kind === "poster" ? `Picture poster · ${mb(it.size_bytes)}` : it.kind === "video" ? `PSF video · ${it.duration_s || "?"} s · ${mb(it.size_bytes)}${it.original_bytes ? ` (from ${mb(it.original_bytes)})` : ""}` : `${it.platform} link`} · {it.views} views</small>
              {it.processing_note && <small className="hla__note">{it.processing_note}</small>}
              {it.kind === "video" && it.processing === "ready" && (
                <select className="fabric-input" value={it.look} onChange={(e) => patch(it.highlight_id, { look: e.target.value })} aria-label="Look">
                  {LOOKS.map(([k, l]) => <option key={k} value={k}>Look: {l}</option>)}
                </select>
              )}
              <div className="hla__acts">
                {it.status !== "published"
                  ? <button className="fabric-button fabric-button--primary" disabled={it.processing !== "ready"} onClick={() => patch(it.highlight_id, { status: "published" })}>Publish</button>
                  : <button className="fabric-button fabric-button--ghost" onClick={() => patch(it.highlight_id, { status: "draft" })}>Unpublish</button>}
                <button className={`fabric-button fabric-button--ghost${it.is_trending ? " is-on" : ""}`} onClick={() => patch(it.highlight_id, { is_trending: !it.is_trending })}>{it.is_trending ? "🔥 Trending" : "Mark trending"}</button>
                <input className="fabric-input hla__order" type="number" defaultValue={it.sort_order} title="Order (smaller first)"
                  onBlur={(e) => Number(e.target.value) !== it.sort_order && patch(it.highlight_id, { sort_order: Number(e.target.value) || 0 })} />
                {it.source_url && <a className="fabric-button fabric-button--ghost" href={it.source_url} target="_blank" rel="noopener noreferrer">Open</a>}
                {it.video_path && <a className="fabric-button fabric-button--ghost" href={it.video_path} target="_blank" rel="noopener noreferrer">Play</a>}
                <button className="fabric-button fabric-button--ghost hla__del" onClick={() => del(it.highlight_id)}>Delete</button>
              </div>
            </div>
          </article>
        ))}
      </div>

      {socials && (
        <form className="hla__card hla__socials" onSubmit={saveSocials}>
          <h2>PSF social links</h2>
          <p className="hla__hint">Shown with the highlights (and the WhatsApp channel button). Leave empty to hide one.</p>
          <div className="hla__sgrid">
            {SOCIAL.map(([k, l]) => (
              <label key={k} className="fabric-label">{l}
                <input className="fabric-input" type="url" placeholder="https://…" value={socials[k] || ""} onChange={(e) => setSocials({ ...socials, [k]: e.target.value })} />
              </label>
            ))}
          </div>
          <button className="fabric-button fabric-button--primary">Save links</button>
        </form>
      )}

      <style>{`
        .hla__forms { display: grid; grid-template-columns: repeat(auto-fit, minmax(320px, 1fr)); gap: 16px; margin-bottom: 20px; }
        .hla__card { display: grid; gap: 10px; align-content: start; padding: 16px; border: 1px solid #e2e8f0; border-radius: 14px; background: #fff; }
        .hla__card h2 { margin: 0; font-size: 17px; }
        .hla__hint { margin: 0; color: #64748b; font-size: 12.5px; }
        .hla__looks { display: flex; gap: 6px; flex-wrap: wrap; }
        .hla__looks button { font: inherit; font-size: 13px; padding: 6px 12px; border-radius: 999px; border: 1px solid #cbd5e1; background: #fff; cursor: pointer; }
        .hla__looks button.is-on { background: #064e3b; color: #fff; border-color: #064e3b; }
        .hla__pv { display: grid; gap: 4px; justify-items: start; }
        .hla__pv video { width: 160px; aspect-ratio: 9 / 16; object-fit: cover; border-radius: 10px; background: #000; }
        .hla__bar { position: relative; height: 26px; border-radius: 8px; background: #f1f5f9; overflow: hidden; }
        .hla__bar span { position: absolute; inset: 0 auto 0 0; background: #10b981; transition: width .2s; }
        .hla__bar b { position: relative; font-size: 12.5px; line-height: 26px; padding-left: 10px; }
        .hla__grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(330px, 1fr)); gap: 12px; margin-bottom: 20px; }
        .hla__item { display: grid; grid-template-columns: 96px minmax(0, 1fr); gap: 12px; padding: 10px; border: 1px solid #e2e8f0; border-radius: 12px; background: #fff; }
        .hla__item--published { border-color: #a7f3d0; box-shadow: inset 3px 0 0 #10b981; }
        .hla__thumb { position: relative; width: 96px; aspect-ratio: 9 / 16; border-radius: 10px; overflow: hidden; background: #0f172a; color: #fff; display: grid; place-items: center; font-size: 12px; text-transform: capitalize; }
        .hla__thumb img { width: 100%; height: 100%; object-fit: cover; }
        .hla__proc { position: absolute; inset: auto 0 0 0; background: #f59e0b; color: #fff; font-size: 11px; font-style: normal; text-align: center; padding: 2px; }
        .hla__proc--bad { background: #dc2626; }
        .hla__cover { position: absolute; top: 4px; right: 4px; background: rgba(0,0,0,.6); font-size: 10.5px; padding: 2px 6px; border-radius: 6px; cursor: pointer; }
        .hla__body { display: grid; gap: 6px; align-content: start; min-width: 0; }
        .hla__body small { color: #64748b; font-size: 12px; }
        .hla__note { color: #b45309 !important; }
        .hla__acts { display: flex; gap: 6px; flex-wrap: wrap; align-items: center; }
        .hla__acts .is-on { background: #fff7ed; border-color: #fdba74; }
        .hla__order { width: 72px; }
        .hla__del { color: #b91c1c; }
        .hla__sgrid { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 10px; }
      `}</style>
    </div>
  );
}
