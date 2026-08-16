"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth/context";
import {
  getBanner,
  updateBanner,
  replaceBannerImage,
  toggleBanner,
  deleteBanner,
} from "@/lib/banners/api";

export default function EditBannerPage() {
  const { id } = useParams();
  const router = useRouter();
  const { accessToken, user } = useAuth();

  const [b, setB] = useState(null);
  const [form, setForm] = useState(null);
  const [error, setError] = useState(null);
  const [savedAt, setSavedAt] = useState(null);
  const [saving, setSaving] = useState(false);
  const [acting, setActing] = useState(false);
  const [replacingImg, setReplacingImg] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const fileRef = useRef(null);

  const canDelete = (user?.privileges || []).includes("post_delete");

  const load = useCallback(async () => {
    if (!accessToken) return;
    try {
      const data = await getBanner(accessToken, id);
      setB(data);
      setForm({
        title_en: data.title_en || "",
        title_rw: data.title_rw || "",
        title_fr: data.title_fr || "",
        subtitle_en: data.subtitle_en || "",
        subtitle_rw: data.subtitle_rw || "",
        subtitle_fr: data.subtitle_fr || "",
        image_alt_en: data.image_alt_en || "",
        image_alt_rw: data.image_alt_rw || "",
        image_alt_fr: data.image_alt_fr || "",
        link_url: data.link_url || "",
        link_label_en: data.link_label_en || "",
        link_label_rw: data.link_label_rw || "",
        link_label_fr: data.link_label_fr || "",
        display_order: data.display_order,
        starts_at: data.starts_at ? data.starts_at.slice(0, 16) : "",
        ends_at: data.ends_at ? data.ends_at.slice(0, 16) : "",
        placement: data.placement || "homepage_hero",
      });
    } catch (e) {
      setError(e.body?.detail || e.message);
    }
  }, [accessToken, id]);

  useEffect(() => {
    load();
  }, [load]);

  function set(k, v) {
    setForm((f) => ({ ...f, [k]: v }));
  }

  async function handleSave(e) {
    e.preventDefault();
    setError(null);
    setSavedAt(null);
    setSaving(true);
    try {
      const payload = { ...form };
      // Normalize empty strings to null
      Object.keys(payload).forEach((k) => {
        if (payload[k] === "") payload[k] = null;
      });
      // datetime-local values need ISO format
      if (payload.starts_at)
        payload.starts_at = new Date(payload.starts_at).toISOString();
      if (payload.ends_at)
        payload.ends_at = new Date(payload.ends_at).toISOString();
      const updated = await updateBanner(accessToken, id, payload);
      setB(updated);
      setSavedAt(new Date());
    } catch (e) {
      setError(e.body?.detail || e.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleImageReplace(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setReplacingImg(true);
    try {
      const updated = await replaceBannerImage(accessToken, id, file);
      setB(updated);
    } catch (e) {
      setError(e.body?.detail || e.message);
    } finally {
      setReplacingImg(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function handleToggle() {
    setActing(true);
    setError(null);
    try {
      setB(await toggleBanner(accessToken, id));
    } catch (e) {
      setError(e.body?.detail || e.message);
    } finally {
      setActing(false);
    }
  }

  async function handleDelete() {
    if (!confirm("Permanently delete this banner? This cannot be undone."))
      return;
    setDeleting(true);
    setError(null);
    try {
      await deleteBanner(accessToken, id);
      router.push("/dashboard/content/banners");
    } catch (e) {
      setError(e.body?.detail || e.message);
      setDeleting(false);
    }
  }

  if (!b || !form)
    return (
      <div className="psf-page">
        <p>Loading banner…</p>
      </div>
    );

  return (
    <div className="psf-page">
      <div className="psf-page__header">
        <h1 className="psf-page__title">{b.title_en || "Untitled banner"}</h1>
        <p className="psf-page__lead">
          <span
            className={`psf-staff__status psf-staff__status--${b.is_active ? "active" : "inactive"}`}
          >
            {b.is_active ? "active" : "inactive"}
          </span>
          {" · "}order{" "}
          <span className="psf-staff__mono">{b.display_order}</span>
        </p>
      </div>

      {error && (
        <div className="psf-auth__alert psf-auth__alert--error">{error}</div>
      )}
      {savedAt && (
        <div className="psf-auth__alert psf-auth__alert--info">
          Saved at {savedAt.toLocaleTimeString()}.
        </div>
      )}

      <form onSubmit={handleSave}>
        {/* IMAGE */}
        <section className="psf-profile__section">
          <h2 className="psf-profile__section-title">Image</h2>
          <div className="psf-cover">
            <div className="psf-cover__preview">
              <img src={b.image_path} alt="banner" />
            </div>
            <div className="psf-cover__actions">
              <input
                ref={fileRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleImageReplace}
                style={{ display: "none" }}
              />
              <button
                type="button"
                className="fabric-button fabric-button--ghost"
                onClick={() => fileRef.current?.click()}
                disabled={replacingImg}
              >
                {replacingImg ? "Uploading…" : "Replace image"}
              </button>
              <p className="psf-page__note">
                JPEG / PNG / WebP. Resized to 2400×1350 max.
              </p>
            </div>
          </div>
        </section>

        {/* MULTILANG TITLE */}
        <section className="psf-profile__section">
          <h2 className="psf-profile__section-title">Title (overlay)</h2>
          <div className="psf-profile__grid">
            <div
              className="psf-profile__field"
              style={{ gridColumn: "1 / -1" }}
            >
              <label className="fabric-label">EN</label>
              <input
                className="fabric-input"
                value={form.title_en}
                onChange={(e) => set("title_en", e.target.value)}
              />
            </div>
            <div className="psf-profile__field">
              <label className="fabric-label">RW</label>
              <input
                className="fabric-input"
                value={form.title_rw}
                onChange={(e) => set("title_rw", e.target.value)}
              />
            </div>
            <div className="psf-profile__field">
              <label className="fabric-label">FR</label>
              <input
                className="fabric-input"
                value={form.title_fr}
                onChange={(e) => set("title_fr", e.target.value)}
              />
            </div>
          </div>
        </section>

        <section className="psf-profile__section">
          <h2 className="psf-profile__section-title">Placement</h2>
          <label className="psf-field">
            <span className="psf-field__label">Where this banner appears</span>
            <select
              className="psf-field__input"
              value={form.placement}
              onChange={(e) => set("placement", e.target.value)}
            >
              <option value="homepage_hero">Homepage hero carousel</option>
            </select>
          </label>
        </section>

        {/* MULTILANG SUBTITLE */}
        <section className="psf-profile__section">
          <h2 className="psf-profile__section-title">Subtitle</h2>
          <div className="psf-profile__grid">
            <div
              className="psf-profile__field"
              style={{ gridColumn: "1 / -1" }}
            >
              <label className="fabric-label">EN</label>
              <input
                className="fabric-input"
                value={form.subtitle_en}
                onChange={(e) => set("subtitle_en", e.target.value)}
              />
            </div>
            <div className="psf-profile__field">
              <label className="fabric-label">RW</label>
              <input
                className="fabric-input"
                value={form.subtitle_rw}
                onChange={(e) => set("subtitle_rw", e.target.value)}
              />
            </div>
            <div className="psf-profile__field">
              <label className="fabric-label">FR</label>
              <input
                className="fabric-input"
                value={form.subtitle_fr}
                onChange={(e) => set("subtitle_fr", e.target.value)}
              />
            </div>
          </div>
        </section>

        {/* IMAGE ALT */}
        <section className="psf-profile__section">
          <h2 className="psf-profile__section-title">
            Image alt text (accessibility)
          </h2>
          <div className="psf-profile__grid">
            <div
              className="psf-profile__field"
              style={{ gridColumn: "1 / -1" }}
            >
              <label className="fabric-label">EN</label>
              <input
                className="fabric-input"
                value={form.image_alt_en}
                onChange={(e) => set("image_alt_en", e.target.value)}
              />
            </div>
            <div className="psf-profile__field">
              <label className="fabric-label">RW</label>
              <input
                className="fabric-input"
                value={form.image_alt_rw}
                onChange={(e) => set("image_alt_rw", e.target.value)}
              />
            </div>
            <div className="psf-profile__field">
              <label className="fabric-label">FR</label>
              <input
                className="fabric-input"
                value={form.image_alt_fr}
                onChange={(e) => set("image_alt_fr", e.target.value)}
              />
            </div>
          </div>
        </section>

        {/* CTA */}
        <section className="psf-profile__section">
          <h2 className="psf-profile__section-title">
            Call to action (optional link)
          </h2>
          <div className="psf-profile__grid">
            <div
              className="psf-profile__field"
              style={{ gridColumn: "1 / -1" }}
            >
              <label className="fabric-label">Link URL</label>
              <input
                className="fabric-input"
                type="url"
                value={form.link_url}
                onChange={(e) => set("link_url", e.target.value)}
                placeholder="https://example.com or /some/internal/path"
              />
            </div>
            <div className="psf-profile__field">
              <label className="fabric-label">Button label (EN)</label>
              <input
                className="fabric-input"
                value={form.link_label_en}
                onChange={(e) => set("link_label_en", e.target.value)}
              />
            </div>
            <div className="psf-profile__field">
              <label className="fabric-label">Button label (RW)</label>
              <input
                className="fabric-input"
                value={form.link_label_rw}
                onChange={(e) => set("link_label_rw", e.target.value)}
              />
            </div>
            <div className="psf-profile__field">
              <label className="fabric-label">Button label (FR)</label>
              <input
                className="fabric-input"
                value={form.link_label_fr}
                onChange={(e) => set("link_label_fr", e.target.value)}
              />
            </div>
          </div>
        </section>

        {/* DISPLAY WINDOW */}
        <section className="psf-profile__section">
          <h2 className="psf-profile__section-title">
            Display window (optional)
          </h2>
          <p
            className="psf-page__note"
            style={{ marginBottom: "var(--fabric-space-3)" }}
          >
            Leave empty to show the banner whenever it's active. Set both to
            bound the display period (e.g. for a time-limited campaign).
          </p>
          <div className="psf-profile__grid">
            <div className="psf-profile__field">
              <label className="fabric-label">Starts at</label>
              <input
                type="datetime-local"
                className="fabric-input"
                value={form.starts_at}
                onChange={(e) => set("starts_at", e.target.value)}
              />
            </div>
            <div className="psf-profile__field">
              <label className="fabric-label">Ends at</label>
              <input
                type="datetime-local"
                className="fabric-input"
                value={form.ends_at}
                onChange={(e) => set("ends_at", e.target.value)}
              />
            </div>
          </div>
        </section>

        {/* STATUS */}
        <section className="psf-profile__section">
          <h2 className="psf-profile__section-title">Status</h2>
          <button
            type="button"
            className={`fabric-button ${b.is_active ? "fabric-button--danger" : "fabric-button--ghost"}`}
            onClick={handleToggle}
            disabled={acting}
          >
            {b.is_active ? "Deactivate banner" : "Reactivate banner"}
          </button>
          <p
            className="psf-page__note"
            style={{ marginTop: "var(--fabric-space-2)" }}
          >
            Inactive banners don't show on the public site, but the row stays in
            the database. To remove entirely, use Delete below.
          </p>
        </section>

        {canDelete && (
          <section
            className="psf-profile__section"
            style={{ borderLeft: "3px solid var(--fabric-red-500)" }}
          >
            <h2 className="psf-profile__section-title">Danger zone</h2>
            <p
              className="psf-page__note"
              style={{ marginBottom: "var(--fabric-space-3)" }}
            >
              Permanently removes this banner from the database. The image file
              stays on disk (orphan; safe to ignore).
            </p>
            <button
              type="button"
              className="fabric-button fabric-button--danger"
              disabled={deleting}
              onClick={handleDelete}
            >
              {deleting ? "Deleting…" : "Delete banner"}
            </button>
          </section>
        )}

        <div className="psf-profile__actions">
          <Link
            href="/dashboard/content/banners"
            className="fabric-button fabric-button--ghost"
          >
            Back to list
          </Link>
          <button
            type="submit"
            className="psf-auth__submit"
            disabled={saving}
            style={{ maxWidth: "200px" }}
          >
            {saving ? "Saving…" : "Save changes"}
          </button>
        </div>
      </form>
    </div>
  );
}
