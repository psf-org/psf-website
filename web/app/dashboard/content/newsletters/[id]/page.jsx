"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth/context";
import {
  getNewsletter,
  updateNewsletter,
  changeNewsletterStatus,
  uploadNewsletterThumbnail,
  replaceNewsletterPdf,
  deleteNewsletter,
} from "@/lib/newsletters/api";

const STATUS_VARIANT = {
  draft: "inactive",
  published: "active",
  archived: "inactive",
};

export default function EditNewsletterPage() {
  const { id } = useParams();
  const router = useRouter();
  const { accessToken, user } = useAuth();

  const [n, setN] = useState(null);
  const [form, setForm] = useState(null);
  const [error, setError] = useState(null);
  const [savedAt, setSavedAt] = useState(null);
  const [saving, setSaving] = useState(false);
  const [transitioning, setTransitioning] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [uploadingThumb, setUploadingThumb] = useState(false);
  const [replacingPdf, setReplacingPdf] = useState(false);

  const thumbRef = useRef(null);
  const pdfRef = useRef(null);

  const privs = user?.privileges || [];
  const canPublish = privs.includes("post_publish");
  const canArchive = privs.includes("post_delete");
  const canDelete = privs.includes("post_delete");

  const load = useCallback(async () => {
    if (!accessToken) return;
    try {
      const data = await getNewsletter(accessToken, id);
      setN(data);
      setForm({
        slug: data.slug,
        title_en: data.title_en,
        title_rw: data.title_rw || "",
        title_fr: data.title_fr || "",
        description_en: data.description_en || "",
        description_rw: data.description_rw || "",
        description_fr: data.description_fr || "",
        publication_month: data.publication_month,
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
      const updated = await updateNewsletter(accessToken, id, form);
      setN(updated);
      setSavedAt(new Date());
    } catch (e) {
      setError(e.body?.detail || e.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleThumbPick(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setUploadingThumb(true);
    try {
      const updated = await uploadNewsletterThumbnail(accessToken, id, file);
      setN(updated);
    } catch (e) {
      setError(e.body?.detail || e.message);
    } finally {
      setUploadingThumb(false);
      if (thumbRef.current) thumbRef.current.value = "";
    }
  }

  async function handlePdfReplace(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (
      !confirm(
        "Replace the existing PDF? The old file stays on disk but the newsletter will reference the new upload.",
      )
    ) {
      if (pdfRef.current) pdfRef.current.value = "";
      return;
    }
    setError(null);
    setReplacingPdf(true);
    try {
      const updated = await replaceNewsletterPdf(accessToken, id, file);
      setN(updated);
    } catch (e) {
      setError(e.body?.detail || e.message);
    } finally {
      setReplacingPdf(false);
      if (pdfRef.current) pdfRef.current.value = "";
    }
  }

  async function transitionTo(target) {
    if (!confirm(`Transition newsletter to ${target}?`)) return;
    setTransitioning(true);
    setError(null);
    try {
      setN(await changeNewsletterStatus(accessToken, id, target));
    } catch (e) {
      setError(e.body?.detail || e.message);
    } finally {
      setTransitioning(false);
    }
  }

  async function handleDelete() {
    if (
      !confirm(
        `Permanently delete this newsletter draft?\n\n` +
          `Only drafts can be deleted. To retire a published newsletter, use Archive instead.\n` +
          `This action cannot be undone.`,
      )
    )
      return;
    setDeleting(true);
    setError(null);
    try {
      await deleteNewsletter(accessToken, id);
      router.push("/dashboard/content/newsletters");
    } catch (e) {
      setError(e.body?.detail || e.message);
      setDeleting(false);
    }
  }

  if (!n || !form)
    return (
      <div className="psf-page">
        <p>Loading newsletter…</p>
      </div>
    );

  const monthLabel = new Date(n.publication_month).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
  });

  return (
    <div className="psf-page">
      <div className="psf-page__header">
        <h1 className="psf-page__title">{n.title_en}</h1>
        <p className="psf-page__lead">
          <span
            className={`psf-staff__status psf-staff__status--${STATUS_VARIANT[n.status]}`}
          >
            {n.status}
          </span>
          {" · "}
          <span className="psf-staff__mono">/{n.slug}</span>
          {" · "}
          {monthLabel}
          {n.published_at && (
            <> · Published {new Date(n.published_at).toLocaleDateString()}</>
          )}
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
        {/* THUMBNAIL */}
        <section className="psf-profile__section">
          <h2 className="psf-profile__section-title">
            Thumbnail (600×600 square)
          </h2>
          <div
            className="psf-cover"
            style={{ gridTemplateColumns: "240px 1fr" }}
          >
            {n.thumbnail_path ? (
              <div
                className="psf-cover__preview"
                style={{ aspectRatio: "1 / 1" }}
              >
                <img src={n.thumbnail_path} alt="Thumbnail" />
              </div>
            ) : (
              <div
                className="psf-cover__placeholder"
                style={{ aspectRatio: "1 / 1" }}
              >
                <span>No thumbnail yet</span>
              </div>
            )}
            <div className="psf-cover__actions">
              <input
                ref={thumbRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleThumbPick}
                style={{ display: "none" }}
              />
              <button
                type="button"
                className="fabric-button fabric-button--ghost"
                onClick={() => thumbRef.current?.click()}
                disabled={uploadingThumb}
              >
                {uploadingThumb
                  ? "Uploading…"
                  : n.thumbnail_path
                    ? "Replace thumbnail"
                    : "Upload thumbnail"}
              </button>
              <p className="psf-page__note">
                JPEG / PNG / WebP. Resized to 600×600 max. Shown as the card
                cover in newsletter listings.
              </p>
            </div>
          </div>
        </section>

        {/* PDF */}
        <section className="psf-profile__section">
          <h2 className="psf-profile__section-title">PDF document</h2>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "var(--fabric-space-3)",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "var(--fabric-space-3)",
                flexWrap: "wrap",
              }}
            >
              <a
                href={n.pdf_path}
                target="_blank"
                rel="noopener noreferrer"
                className="fabric-button fabric-button--ghost"
              >
                📄 Open current PDF
              </a>
              <span className="psf-page__note">
                {n.pdf_size_bytes
                  ? `${(n.pdf_size_bytes / 1024 / 1024).toFixed(2)} MB`
                  : ""}{" "}
                · {n.download_count} downloads
              </span>
            </div>
            <div>
              <input
                ref={pdfRef}
                type="file"
                accept="application/pdf"
                onChange={handlePdfReplace}
                style={{ display: "none" }}
              />
              <button
                type="button"
                className="fabric-button fabric-button--ghost"
                onClick={() => pdfRef.current?.click()}
                disabled={replacingPdf}
              >
                {replacingPdf ? "Uploading…" : "Replace PDF"}
              </button>
            </div>
          </div>
        </section>

        {/* TITLES */}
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
              <label className="fabric-label">Publication month</label>
              <input
                type="date"
                className="fabric-input"
                value={form.publication_month}
                onChange={(e) => set("publication_month", e.target.value)}
              />
            </div>
          </div>
        </section>

        {/* DESCRIPTION */}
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
                rows={3}
                value={form.description_rw}
                onChange={(e) => set("description_rw", e.target.value)}
              />
            </div>
            <div className="psf-profile__field">
              <label className="fabric-label">FR</label>
              <textarea
                className="fabric-input"
                rows={3}
                value={form.description_fr}
                onChange={(e) => set("description_fr", e.target.value)}
              />
            </div>
          </div>
        </section>

        {/* SETTINGS */}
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
              AI/search engine indexable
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

        {/* PUBLISH */}
        <section className="psf-profile__section psf-publish-panel">
          <h2 className="psf-profile__section-title">Publication</h2>
          <div className="psf-publish-panel__status">
            Current status:{" "}
            <span
              className={`psf-staff__status psf-staff__status--${STATUS_VARIANT[n.status]}`}
            >
              {n.status}
            </span>
          </div>
          <div className="psf-publish-panel__actions">
            {n.status === "draft" && canPublish && (
              <button
                type="button"
                className="psf-publish-panel__publish-btn"
                disabled={transitioning}
                onClick={() => transitionTo("published")}
              >
                ✓ Publish now
              </button>
            )}
            {n.status === "published" && (
              <button
                type="button"
                className="fabric-button fabric-button--ghost"
                disabled={transitioning}
                onClick={() => transitionTo("draft")}
              >
                Un-publish (back to draft)
              </button>
            )}
            {n.status !== "archived" && canArchive && (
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

        {n.status === "draft" && canDelete && (
          <section
            className="psf-profile__section"
            style={{ borderLeft: "3px solid var(--fabric-red-500)" }}
          >
            <h2 className="psf-profile__section-title">Danger zone</h2>
            <p
              className="psf-page__note"
              style={{ marginBottom: "var(--fabric-space-3)" }}
            >
              Deleting permanently removes this newsletter from the database.
              Only available while in draft. Use Archive for published
              newsletters.
            </p>
            <button
              type="button"
              className="fabric-button fabric-button--danger"
              disabled={deleting}
              onClick={handleDelete}
            >
              {deleting ? "Deleting…" : "Delete draft permanently"}
            </button>
          </section>
        )}

        <div className="psf-profile__actions">
          <Link
            href="/dashboard/content/newsletters"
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
