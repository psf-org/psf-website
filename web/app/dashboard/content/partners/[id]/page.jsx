"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth/context";
import {
  getPartner,
  updatePartner,
  uploadPartnerLogo,
  deletePartner,
} from "@/lib/partners/api";

const CATEGORIES = [
  "platinum",
  "gold",
  "silver",
  "bronze",
  "media",
  "institutional",
  "standard",
];

export default function EditPartnerPage() {
  const { id } = useParams();
  const router = useRouter();
  const { accessToken, user } = useAuth();

  const [p, setP] = useState(null);
  const [form, setForm] = useState(null);
  const [error, setError] = useState(null);
  const [savedAt, setSavedAt] = useState(null);
  const [saving, setSaving] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const logoRef = useRef(null);

  const canDelete = (user?.privileges || []).includes("post_delete");

  const load = useCallback(async () => {
    if (!accessToken) return;
    try {
      const data = await getPartner(accessToken, id);
      setP(data);
      setForm({
        name: data.name,
        slug: data.slug,
        description_en: data.description_en || "",
        description_rw: data.description_rw || "",
        description_fr: data.description_fr || "",
        website_url: data.website_url || "",
        category: data.category,
        display_order: data.display_order,
        is_active: data.is_active,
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
      const updated = await updatePartner(accessToken, id, payload);
      setP(updated);
      setSavedAt(new Date());
    } catch (e) {
      setError(e.body?.detail || e.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleLogoPick(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingLogo(true);
    try {
      const updated = await uploadPartnerLogo(accessToken, id, file);
      setP(updated);
    } catch (e) {
      setError(e.body?.detail || e.message);
    } finally {
      setUploadingLogo(false);
      if (logoRef.current) logoRef.current.value = "";
    }
  }

  async function handleDelete() {
    if (!confirm("Permanently delete this partner?")) return;
    setDeleting(true);
    try {
      await deletePartner(accessToken, id);
      router.push("/dashboard/content/partners");
    } catch (e) {
      setError(e.body?.detail || e.message);
      setDeleting(false);
    }
  }

  if (!p || !form)
    return (
      <div className="psf-page">
        <p>Loading partner…</p>
      </div>
    );

  return (
    <div className="psf-page">
      <div className="psf-page__header">
        <h1 className="psf-page__title">{p.name}</h1>
        <p className="psf-page__lead">
          <span
            className={`psf-staff__status psf-staff__status--${p.is_active ? "active" : "inactive"}`}
          >
            {p.is_active ? "active" : "inactive"}
          </span>
          {" · "}
          {p.category}
          {" · "}
          <span className="psf-staff__mono">/{p.slug}</span>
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
        {/* LOGO */}
        <section className="psf-profile__section">
          <h2 className="psf-profile__section-title">Logo</h2>
          <div
            className="psf-cover"
            style={{ gridTemplateColumns: "240px 1fr" }}
          >
            {p.logo_path ? (
              <div
                className="psf-cover__preview"
                style={{
                  aspectRatio: "3 / 2",
                  background: "white",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  padding: "var(--fabric-space-3)",
                }}
              >
                <img
                  src={p.logo_path}
                  alt={p.name}
                  style={{
                    maxWidth: "100%",
                    maxHeight: "100%",
                    objectFit: "contain",
                  }}
                />
              </div>
            ) : (
              <div
                className="psf-cover__placeholder"
                style={{ aspectRatio: "3 / 2" }}
              >
                <span>No logo</span>
              </div>
            )}
            <div className="psf-cover__actions">
              <input
                ref={logoRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleLogoPick}
                style={{ display: "none" }}
              />
              <button
                type="button"
                className="fabric-button fabric-button--ghost"
                onClick={() => logoRef.current?.click()}
                disabled={uploadingLogo}
              >
                {uploadingLogo
                  ? "Uploading…"
                  : p.logo_path
                    ? "Replace logo"
                    : "Upload logo"}
              </button>
              <p className="psf-page__note">
                JPEG / PNG / WebP. Resized to 600×400 max.
              </p>
            </div>
          </div>
        </section>

        {/* IDENTITY */}
        <section className="psf-profile__section">
          <h2 className="psf-profile__section-title">Identity</h2>
          <div className="psf-profile__grid">
            <div
              className="psf-profile__field"
              style={{ gridColumn: "1 / -1" }}
            >
              <label className="fabric-label">Organization name *</label>
              <input
                className="fabric-input"
                value={form.name}
                onChange={(e) => set("name", e.target.value)}
                required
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
              <label className="fabric-label">Category</label>
              <select
                className="fabric-input"
                value={form.category}
                onChange={(e) => set("category", e.target.value)}
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div className="psf-profile__field">
              <label className="fabric-label">Display order</label>
              <input
                type="number"
                className="fabric-input"
                value={form.display_order}
                onChange={(e) =>
                  set("display_order", parseInt(e.target.value) || 0)
                }
              />
              <div className="psf-page__note">
                Lower numbers appear first within the category
              </div>
            </div>
            <div className="psf-profile__field">
              <label className="fabric-label">Website URL</label>
              <input
                type="url"
                className="fabric-input"
                value={form.website_url}
                onChange={(e) => set("website_url", e.target.value)}
                placeholder="https://..."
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

        {/* ACTIVE */}
        <section className="psf-profile__section">
          <h2 className="psf-profile__section-title">Visibility</h2>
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
              checked={form.is_active}
              onChange={(e) => set("is_active", e.target.checked)}
            />
            Active (shown on public site)
          </label>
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
              Permanently removes this partner from the database. The logo file
              stays on disk (orphan; safe to ignore).
            </p>
            <button
              type="button"
              className="fabric-button fabric-button--danger"
              disabled={deleting}
              onClick={handleDelete}
            >
              {deleting ? "Deleting…" : "Delete partner"}
            </button>
          </section>
        )}

        <div className="psf-profile__actions">
          <Link
            href="/dashboard/content/partners"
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
