"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth/context";
import {
  getGallery,
  updateGallery,
  uploadGalleryItems,
  deleteGalleryItem,
  changeGalleryStatus,
  deleteGallery,
} from "@/lib/galleries/api";

const STATUS_VARIANT = {
  draft: "inactive",
  published: "active",
  archived: "inactive",
};

export default function EditGalleryPage() {
  const { id } = useParams();
  const router = useRouter();
  const { accessToken, user } = useAuth();

  const [g, setG] = useState(null);
  const [form, setForm] = useState(null);
  const [error, setError] = useState(null);
  const [savedAt, setSavedAt] = useState(null);
  const [saving, setSaving] = useState(false);
  const [transitioning, setTransitioning] = useState(false);
  const [deletingItem, setDeletingItem] = useState(null);
  const [deletingGallery, setDeletingGallery] = useState(false);
  const [uploading, setUploading] = useState(false);
  const filesRef = useRef(null);

  const privs = user?.privileges || [];
  const canPublish = privs.includes("post_publish");
  const canArchive = privs.includes("post_delete");
  const canDelete = privs.includes("post_delete");

  const load = useCallback(async () => {
    if (!accessToken) return;
    try {
      const data = await getGallery(accessToken, id);
      setG(data);
      setForm({
        slug: data.slug,
        title_en: data.title_en,
        title_rw: data.title_rw || "",
        title_fr: data.title_fr || "",
        description_en: data.description_en || "",
        description_rw: data.description_rw || "",
        description_fr: data.description_fr || "",
        event_id: data.event_id || "",
        is_featured: data.is_featured,
        ai_indexable: data.ai_indexable,
        is_public_visible: data.is_public_visible,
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
      Object.keys(payload).forEach((k) => {
        if (payload[k] === "") payload[k] = null;
      });
      if (payload.event_id) payload.event_id = parseInt(payload.event_id);
      const updated = await updateGallery(accessToken, id, payload);
      setG(updated);
      setSavedAt(new Date());
    } catch (e) {
      setError(e.body?.detail || e.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleFilesPick(e) {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setUploading(true);
    setError(null);
    try {
      const updated = await uploadGalleryItems(accessToken, id, files);
      setG(updated);
    } catch (e) {
      setError(e.body?.detail || e.message);
    } finally {
      setUploading(false);
      if (filesRef.current) filesRef.current.value = "";
    }
  }

  async function handleDeleteItem(itemId) {
    if (!confirm("Delete this photo from the gallery?")) return;
    setDeletingItem(itemId);
    try {
      await deleteGalleryItem(accessToken, itemId);
      setG((prev) => ({
        ...prev,
        items: prev.items.filter((i) => i.item_id !== itemId),
      }));
    } catch (e) {
      setError(e.body?.detail || e.message);
    } finally {
      setDeletingItem(null);
    }
  }

  async function transitionTo(target) {
    if (!confirm(`Transition gallery to ${target}?`)) return;
    setTransitioning(true);
    try {
      setG(await changeGalleryStatus(accessToken, id, target));
    } catch (e) {
      setError(e.body?.detail || e.message);
    } finally {
      setTransitioning(false);
    }
  }

  async function handleDeleteGallery() {
    if (!confirm("Permanently delete this draft gallery and all its photos?"))
      return;
    setDeletingGallery(true);
    try {
      await deleteGallery(accessToken, id);
      router.push("/dashboard/content/galleries");
    } catch (e) {
      setError(e.body?.detail || e.message);
      setDeletingGallery(false);
    }
  }

  if (!g || !form)
    return (
      <div className="psf-page">
        <p>Loading gallery…</p>
      </div>
    );

  return (
    <div className="psf-page">
      <div className="psf-page__header">
        <h1 className="psf-page__title">{g.title_en}</h1>
        <p className="psf-page__lead">
          <span
            className={`psf-staff__status psf-staff__status--${STATUS_VARIANT[g.status]}`}
          >
            {g.status}
          </span>
          {" · "}
          <span className="psf-staff__mono">/{g.slug}</span>
          {" · "}
          {g.items.length} photos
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

      <section className="psf-profile__section">
        <h2 className="psf-profile__section-title">Photos</h2>
        <div className="psf-gallery-items">
          {g.items.map((item) => (
            <div key={item.item_id} className="psf-gallery-item">
              <img src={item.image_path} alt={item.alt_en || ""} />
              <button
                type="button"
                className="psf-gallery-item__delete"
                onClick={() => handleDeleteItem(item.item_id)}
                disabled={deletingItem === item.item_id}
              >
                {deletingItem === item.item_id ? "…" : "✕"}
              </button>
            </div>
          ))}
          <label className="psf-gallery-upload">
            <input
              ref={filesRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              onChange={handleFilesPick}
              style={{ display: "none" }}
            />
            <span style={{ fontSize: "2rem" }}>+</span>
            <span style={{ marginTop: 8 }}>
              {uploading ? "Uploading…" : "Add photos"}
            </span>
            <span
              className="psf-page__note"
              style={{ marginTop: 4, fontSize: "0.75rem" }}
            >
              JPEG, PNG, WebP — multiple OK
            </span>
          </label>
        </div>
      </section>

      <form onSubmit={handleSave}>
        <section className="psf-profile__section">
          <h2 className="psf-profile__section-title">Title & slug</h2>
          <div className="psf-profile__grid">
            <div
              className="psf-profile__field"
              style={{ gridColumn: "1 / -1" }}
            >
              <label className="fabric-label">Title (EN) *</label>
              <input
                className="fabric-input"
                value={form.title_en}
                onChange={(e) => set("title_en", e.target.value)}
                required
              />
            </div>
            <div className="psf-profile__field">
              <label className="fabric-label">Title (RW)</label>
              <input
                className="fabric-input"
                value={form.title_rw}
                onChange={(e) => set("title_rw", e.target.value)}
              />
            </div>
            <div className="psf-profile__field">
              <label className="fabric-label">Title (FR)</label>
              <input
                className="fabric-input"
                value={form.title_fr}
                onChange={(e) => set("title_fr", e.target.value)}
              />
            </div>
            <div className="psf-profile__field">
              <label className="fabric-label">Slug</label>
              <input
                className="fabric-input"
                value={form.slug}
                onChange={(e) => set("slug", e.target.value)}
              />
            </div>
            <div className="psf-profile__field">
              <label className="fabric-label">Linked event ID</label>
              <input
                type="number"
                className="fabric-input"
                value={form.event_id}
                onChange={(e) => set("event_id", e.target.value)}
              />
            </div>
          </div>
        </section>

        <section className="psf-profile__section">
          <h2 className="psf-profile__section-title">Description</h2>
          <div className="psf-profile__grid">
            <div
              className="psf-profile__field"
              style={{ gridColumn: "1 / -1" }}
            >
              <label className="fabric-label">EN</label>
              <textarea
                className="fabric-input"
                rows={3}
                value={form.description_en}
                onChange={(e) => set("description_en", e.target.value)}
              />
            </div>
            <div className="psf-profile__field">
              <label className="fabric-label">RW</label>
              <textarea
                className="fabric-input"
                rows={2}
                value={form.description_rw}
                onChange={(e) => set("description_rw", e.target.value)}
              />
            </div>
            <div className="psf-profile__field">
              <label className="fabric-label">FR</label>
              <textarea
                className="fabric-input"
                rows={2}
                value={form.description_fr}
                onChange={(e) => set("description_fr", e.target.value)}
              />
            </div>
          </div>
        </section>

        <section className="psf-profile__section">
          <h2 className="psf-profile__section-title">Settings</h2>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "var(--fabric-space-3)",
            }}
          >
            <label
              style={{
                display: "flex",
                alignItems: "center",
                gap: "var(--fabric-space-2)",
                cursor: "pointer",
              }}
            >
              <input
                type="checkbox"
                checked={form.is_featured}
                onChange={(e) => set("is_featured", e.target.checked)}
              />{" "}
              Featured
            </label>
            <label
              style={{
                display: "flex",
                alignItems: "center",
                gap: "var(--fabric-space-2)",
                cursor: "pointer",
              }}
            >
              <input
                type="checkbox"
                checked={form.ai_indexable}
                onChange={(e) => set("ai_indexable", e.target.checked)}
              />{" "}
              AI/search indexable
            </label>
            <label
              style={{
                display: "flex",
                alignItems: "center",
                gap: "var(--fabric-space-2)",
                cursor: "pointer",
              }}
            >
              <input
                type="checkbox"
                checked={form.is_public_visible}
                onChange={(e) => set("is_public_visible", e.target.checked)}
              />{" "}
              Public visible when published
            </label>
          </div>
        </section>

        <section className="psf-profile__section psf-publish-panel">
          <h2 className="psf-profile__section-title">Publication</h2>
          <div className="psf-publish-panel__status">
            Current status:{" "}
            <span
              className={`psf-staff__status psf-staff__status--${STATUS_VARIANT[g.status]}`}
            >
              {g.status}
            </span>
          </div>
          <div className="psf-publish-panel__actions">
            {g.status === "draft" && canPublish && (
              <button
                type="button"
                className="psf-publish-panel__publish-btn"
                disabled={transitioning}
                onClick={() => transitionTo("published")}
              >
                ✓ Publish now
              </button>
            )}
            {g.status === "published" && (
              <button
                type="button"
                className="fabric-button fabric-button--ghost"
                disabled={transitioning}
                onClick={() => transitionTo("draft")}
              >
                Un-publish (back to draft)
              </button>
            )}
            {g.status !== "archived" && canArchive && (
              <button
                type="button"
                className="fabric-button fabric-button--danger"
                disabled={transitioning}
                onClick={() => transitionTo("archived")}
              >
                Archive
              </button>
            )}
          </div>
        </section>

        {g.status === "draft" && canDelete && (
          <section
            className="psf-profile__section"
            style={{ borderLeft: "3px solid var(--fabric-red-500)" }}
          >
            <h2 className="psf-profile__section-title">Danger zone</h2>
            <p
              className="psf-page__note"
              style={{ marginBottom: "var(--fabric-space-3)" }}
            >
              Deletes the gallery AND all its photos (cascade). Only for drafts.
            </p>
            <button
              type="button"
              className="fabric-button fabric-button--danger"
              disabled={deletingGallery}
              onClick={handleDeleteGallery}
            >
              {deletingGallery ? "Deleting…" : "Delete draft gallery + photos"}
            </button>
          </section>
        )}

        <div className="psf-profile__actions">
          <Link
            href="/dashboard/content/galleries"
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
