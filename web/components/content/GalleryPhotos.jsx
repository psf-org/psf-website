"use client";
// Step 15 (GUIDE-025): photos panel of a gallery in the dashboard.
// Cover preview, "Set as cover" per photo (otherwise the first photo is used on the website), drag-and-drop upload,
// caption per photo, delete, link to the public page.
import { useRef, useState } from "react";
import { uploadGalleryItems, deleteGalleryItem, updateGalleryItem } from "@/lib/galleries/api";
import "./GalleryPhotos.css";

const PUBLIC_SITE = process.env.NEXT_PUBLIC_PUBLIC_SITE_URL || "https://psf.org.rw";

async function putCover(token, galleryId, itemId) {
  const res = await fetch(`/api/v1/content/galleries/${galleryId}/cover`, {
    method: "PUT", credentials: "include",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ item_id: itemId }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.detail || `HTTP ${res.status}`);
  return data.cover_image_path;
}

export default function GalleryPhotos({ g, setG, token, onError }) {
  const [busy, setBusy] = useState(null);
  const [drag, setDrag] = useState(false);
  const [uploading, setUploading] = useState(0);
  const input = useRef(null);
  const items = g.items || [];
  const coverPath = g.cover_image_path || items[0]?.image_path || null;
  const auto = !g.cover_image_path;

  async function upload(files) {
    const list = Array.from(files || []).filter((f) => /^image\/(jpeg|png|webp)$/.test(f.type));
    if (!list.length) { onError("Choose JPEG, PNG or WebP photos."); return; }
    setUploading(list.length); onError(null);
    try { setG(await uploadGalleryItems(token, g.gallery_id, list)); }
    catch (e) { onError(e.body?.detail || e.message); }
    finally { setUploading(0); if (input.current) input.current.value = ""; }
  }

  async function makeCover(item) {
    setBusy(`c${item?.item_id ?? "auto"}`); onError(null);
    try {
      const path = await putCover(token, g.gallery_id, item ? item.item_id : null);
      setG((p) => ({ ...p, cover_image_path: path }));
    } catch (e) { onError(e.message); } finally { setBusy(null); }
  }

  async function remove(item) {
    if (!confirm("Delete this photo from the gallery?")) return;
    setBusy(`d${item.item_id}`);
    try {
      await deleteGalleryItem(token, item.item_id);
      setG((p) => ({ ...p, items: p.items.filter((i) => i.item_id !== item.item_id),
        cover_image_path: p.cover_image_path === item.image_path ? null : p.cover_image_path }));
      if (g.cover_image_path === item.image_path) await putCover(token, g.gallery_id, null).catch(() => {});
    } catch (e) { onError(e.body?.detail || e.message); } finally { setBusy(null); }
  }

  async function caption(item, text) {
    if ((item.caption_en || "") === text) return;
    try {
      const upd = await updateGalleryItem(token, item.item_id, { caption_en: text || null });
      setG((p) => ({ ...p, items: p.items.map((i) => (i.item_id === item.item_id ? { ...i, ...upd } : i)) }));
    } catch (e) { onError(e.body?.detail || e.message); }
  }

  return (
    <section className="psf-profile__section gph">
      <div className="gph__head">
        <h2 className="psf-profile__section-title">Photos <span className="gph__n">{items.length}</span></h2>
        {g.status === "published" && (
          <a className="fabric-button fabric-button--ghost gph__view" href={`${PUBLIC_SITE}/gallery/${g.slug}`} target="_blank" rel="noreferrer">
            View on website ↗
          </a>
        )}
      </div>

      <div className="gph__top">
        <div className="gph__cover">
          {coverPath ? <img loading="lazy" decoding="async" src={coverPath} alt="" /> : <div className="gph__cover-empty">No cover yet</div>}
          <span className="gph__cover-tag">{coverPath ? (auto ? "Cover · automatic (first photo)" : "Cover") : "Cover"}</span>
          {!auto && <button type="button" className="gph__cover-reset" disabled={busy === "cauto"} onClick={() => makeCover(null)}>Use first photo</button>}
        </div>
        <label className={`gph__drop${drag ? " is-drag" : ""}`}
          onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)}
          onDrop={(e) => { e.preventDefault(); setDrag(false); upload(e.dataTransfer.files); }}>
          <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={(e) => upload(e.target.files)} />
          <span className="gph__drop-icon">＋</span>
          <b>{uploading ? `Uploading ${uploading} photo${uploading === 1 ? "" : "s"}…` : "Add photos"}</b>
          <span>Drop files here or click · JPEG, PNG, WebP · several at once</span>
        </label>
      </div>

      {items.length === 0 ? (
        <p className="psf-page__note">No photos yet. The website shows a PSF placeholder until you add some.</p>
      ) : (
        <div className="gph__grid">
          {items.map((it) => {
            const isCover = it.image_path === coverPath;
            return (
              <figure key={it.item_id} className={`gph__item${isCover ? " is-cover" : ""}`}>
                <div className="gph__img">
                  <img src={it.image_path} alt={it.alt_en || ""} loading="lazy" />
                  {isCover && <span className="gph__badge">Cover</span>}
                  <div className="gph__acts">
                    {!isCover && (
                      <button type="button" onClick={() => makeCover(it)} disabled={busy === `c${it.item_id}`}>Set as cover</button>
                    )}
                    <button type="button" className="is-del" onClick={() => remove(it)} disabled={busy === `d${it.item_id}`}
                      aria-label="Delete photo">{busy === `d${it.item_id}` ? "…" : "Delete"}</button>
                  </div>
                </div>
                <input className="gph__cap" defaultValue={it.caption_en || ""} placeholder="Caption (optional)"
                  onBlur={(e) => caption(it, e.target.value.trim())} maxLength={500} />
              </figure>
            );
          })}
        </div>
      )}
    </section>
  );
}
