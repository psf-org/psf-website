"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth/context";
import {
  getAnnouncement,
  updateAnnouncement,
  uploadAnnouncementIcon,
  changeAnnouncementStatus,
  deleteAnnouncement,
} from "@/lib/admin/announcements/api";
import {
  TYPE_LABELS,
  LAYOUT_LABELS,
  STATUS_VARIANT,
} from "@/lib/admin/announcements/labels";

export default function EditAnnouncementPage() {
  const { id } = useParams();
  const router = useRouter();
  const { accessToken, user } = useAuth();
  const isSuperAdmin = user?.role_code === "R01";

  const [a, setA] = useState(null);
  const [form, setForm] = useState(null);
  const [error, setError] = useState(null);
  const [savedAt, setSavedAt] = useState(null);
  const [saving, setSaving] = useState(false);
  const [transitioning, setTransitioning] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [uploadingIcon, setUploadingIcon] = useState(false);
  const iconRef = useRef(null);

  const load = useCallback(async () => {
    if (!accessToken) return;
    try {
      const data = await getAnnouncement(accessToken, id);
      setA(data);
      setForm({
        layout_variant: data.layout_variant,
        title_en: data.title_en || "",
        title_rw: data.title_rw || "",
        title_fr: data.title_fr || "",
        subtitle_en: data.subtitle_en || "",
        subtitle_rw: data.subtitle_rw || "",
        subtitle_fr: data.subtitle_fr || "",
        tagline_en: data.tagline_en || "",
        tagline_rw: data.tagline_rw || "",
        tagline_fr: data.tagline_fr || "",
        countdown_target_at: data.countdown_target_at
          ? data.countdown_target_at.slice(0, 16)
          : "",
        countdown_label_en: data.countdown_label_en,
        countdown_label_rw: data.countdown_label_rw || "",
        countdown_label_fr: data.countdown_label_fr || "",
        background_color: data.background_color,
        text_color: data.text_color,
        accent_color: data.accent_color || "#f97316",
        cta_label_en: data.cta_label_en || "",
        cta_label_rw: data.cta_label_rw || "",
        cta_label_fr: data.cta_label_fr || "",
        cta_url: data.cta_url || "",
        cta_open_in_new_tab: data.cta_open_in_new_tab,
        starts_at: data.starts_at.slice(0, 16),
        ends_at: data.ends_at.slice(0, 16),
        requires_super_admin: data.requires_super_admin,
        display_order: data.display_order,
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
      if (payload.starts_at)
        payload.starts_at = new Date(payload.starts_at).toISOString();
      if (payload.ends_at)
        payload.ends_at = new Date(payload.ends_at).toISOString();
      if (payload.countdown_target_at)
        payload.countdown_target_at = new Date(
          payload.countdown_target_at,
        ).toISOString();
      setA(await updateAnnouncement(accessToken, id, payload));
      setSavedAt(new Date());
    } catch (e) {
      setError(e.body?.detail || e.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleIconPick(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingIcon(true);
    try {
      setA(await uploadAnnouncementIcon(accessToken, id, file));
    } catch (e) {
      setError(e.body?.detail || e.message);
    } finally {
      setUploadingIcon(false);
      if (iconRef.current) iconRef.current.value = "";
    }
  }

  async function transitionTo(target) {
    if (!confirm(`Set status to '${target}'?`)) return;
    setTransitioning(true);
    try {
      setA(await changeAnnouncementStatus(accessToken, id, target));
    } catch (e) {
      setError(e.body?.detail || e.message);
    } finally {
      setTransitioning(false);
    }
  }

  async function handleDelete() {
    if (!confirm("Permanently delete this draft announcement?")) return;
    setDeleting(true);
    try {
      await deleteAnnouncement(accessToken, id);
      router.push("/dashboard/content/announcements");
    } catch (e) {
      setError(e.body?.detail || e.message);
      setDeleting(false);
    }
  }

  if (!a || !form)
    return (
      <div className="psf-page">
        <p>Loading…</p>
      </div>
    );

  const tl = TYPE_LABELS[a.announcement_type] || {
    display: a.announcement_type,
    icon: "📢",
  };
  const canEdit = !a.requires_super_admin || isSuperAdmin;

  return (
    <div className="psf-page">
      <div className="psf-page__header">
        <h1 className="psf-page__title">
          {tl.icon} {a.title_en || "(untitled)"}
        </h1>
        <p className="psf-page__lead">
          <span
            className={`psf-staff__status psf-staff__status--${STATUS_VARIANT[a.status]}`}
          >
            {a.status}
          </span>
          {" · "}
          {tl.display} ({a.announcement_type}) ·{" "}
          {LAYOUT_LABELS[a.layout_variant]}
          {a.requires_super_admin && <> · 🔒 super admin only</>}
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
        <h2 className="psf-profile__section-title">Live preview</h2>
        <PreviewBar
          form={form}
          layout={form.layout_variant}
          iconUrl={a.icon_image_path}
        />
      </section>

      <section className="psf-profile__section">
        <h2 className="psf-profile__section-title">Icon (optional)</h2>
        <div
          className="psf-cover"
          style={{ gridTemplateColumns: "120px 1fr", alignItems: "center" }}
        >
          {a.icon_image_path ? (
            <img
              src={a.icon_image_path}
              alt=""
              style={{
                width: 80,
                height: 80,
                objectFit: "contain",
                borderRadius: "var(--fabric-radius)",
                background: a.background_color,
                padding: 8,
              }}
            />
          ) : (
            <div
              style={{
                width: 80,
                height: 80,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                background: "var(--fabric-gray-100)",
                borderRadius: "var(--fabric-radius)",
                fontSize: "2em",
              }}
            >
              {tl.icon}
            </div>
          )}
          <div>
            <input
              ref={iconRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/svg+xml"
              onChange={handleIconPick}
              style={{ display: "none" }}
            />
            <button
              type="button"
              className="fabric-button fabric-button--ghost"
              disabled={uploadingIcon || !canEdit}
              onClick={() => iconRef.current?.click()}
            >
              {uploadingIcon
                ? "Uploading…"
                : a.icon_image_path
                  ? "Replace icon"
                  : "Upload icon"}
            </button>
            <p className="psf-page__note">
              Resized to 128×128 max, WebP output. Transparent PNG works best.
            </p>
          </div>
        </div>
      </section>

      <form onSubmit={handleSave}>
        <section className="psf-profile__section">
          <h2 className="psf-profile__section-title">Layout & content</h2>
          <div className="psf-profile__field">
            <label className="fabric-label">Layout variant</label>
            <select
              className="fabric-input"
              value={form.layout_variant}
              onChange={(e) => set("layout_variant", e.target.value)}
              disabled={!canEdit}
            >
              {Object.entries(LAYOUT_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </div>
          <div
            className="psf-profile__grid"
            style={{ marginTop: "var(--fabric-space-3)" }}
          >
            <div
              className="psf-profile__field"
              style={{ gridColumn: "1 / -1" }}
            >
              <label className="fabric-label">Title (EN)</label>
              <input
                className="fabric-input"
                value={form.title_en}
                onChange={(e) => set("title_en", e.target.value)}
                disabled={!canEdit}
              />
            </div>
            <div className="psf-profile__field">
              <label className="fabric-label">Title (RW)</label>
              <input
                className="fabric-input"
                value={form.title_rw}
                onChange={(e) => set("title_rw", e.target.value)}
                disabled={!canEdit}
              />
            </div>
            <div className="psf-profile__field">
              <label className="fabric-label">Title (FR)</label>
              <input
                className="fabric-input"
                value={form.title_fr}
                onChange={(e) => set("title_fr", e.target.value)}
                disabled={!canEdit}
              />
            </div>
            <div
              className="psf-profile__field"
              style={{ gridColumn: "1 / -1" }}
            >
              <label className="fabric-label">Subtitle (EN)</label>
              <input
                className="fabric-input"
                value={form.subtitle_en}
                onChange={(e) => set("subtitle_en", e.target.value)}
                disabled={!canEdit}
              />
            </div>
            <div
              className="psf-profile__field"
              style={{ gridColumn: "1 / -1" }}
            >
              <label className="fabric-label">Tagline (EN)</label>
              <input
                className="fabric-input"
                value={form.tagline_en}
                onChange={(e) => set("tagline_en", e.target.value)}
                disabled={!canEdit}
              />
            </div>
          </div>
        </section>

        <section className="psf-profile__section">
          <h2 className="psf-profile__section-title">Countdown</h2>
          <div className="psf-profile__grid">
            <div className="psf-profile__field">
              <label className="fabric-label">Target date/time</label>
              <input
                type="datetime-local"
                className="fabric-input"
                value={form.countdown_target_at}
                onChange={(e) => set("countdown_target_at", e.target.value)}
                disabled={!canEdit}
              />
            </div>
            <div className="psf-profile__field">
              <label className="fabric-label">Label (EN)</label>
              <input
                className="fabric-input"
                value={form.countdown_label_en}
                onChange={(e) => set("countdown_label_en", e.target.value)}
                disabled={!canEdit}
              />
            </div>
          </div>
        </section>

        <section className="psf-profile__section">
          <h2 className="psf-profile__section-title">Colors</h2>
          <div className="psf-profile__grid">
            <div className="psf-profile__field">
              <label className="fabric-label">Background</label>
              <input
                type="color"
                className="fabric-input"
                value={form.background_color}
                onChange={(e) => set("background_color", e.target.value)}
                disabled={!canEdit}
              />
            </div>
            <div className="psf-profile__field">
              <label className="fabric-label">Text</label>
              <input
                type="color"
                className="fabric-input"
                value={form.text_color}
                onChange={(e) => set("text_color", e.target.value)}
                disabled={!canEdit}
              />
            </div>
            <div className="psf-profile__field">
              <label className="fabric-label">Accent</label>
              <input
                type="color"
                className="fabric-input"
                value={form.accent_color}
                onChange={(e) => set("accent_color", e.target.value)}
                disabled={!canEdit}
              />
            </div>
          </div>
        </section>

        <section className="psf-profile__section">
          <h2 className="psf-profile__section-title">CTA (optional)</h2>
          <div className="psf-profile__grid">
            <div className="psf-profile__field">
              <label className="fabric-label">Label (EN)</label>
              <input
                className="fabric-input"
                value={form.cta_label_en}
                onChange={(e) => set("cta_label_en", e.target.value)}
                disabled={!canEdit}
              />
            </div>
            <div className="psf-profile__field">
              <label className="fabric-label">URL</label>
              <input
                type="url"
                className="fabric-input"
                value={form.cta_url}
                onChange={(e) => set("cta_url", e.target.value)}
                disabled={!canEdit}
              />
            </div>
            <div
              className="psf-profile__field"
              style={{ gridColumn: "1 / -1" }}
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
                  checked={form.cta_open_in_new_tab}
                  onChange={(e) => set("cta_open_in_new_tab", e.target.checked)}
                  disabled={!canEdit}
                />
                Open link in new tab
              </label>
            </div>
          </div>
        </section>

        <section className="psf-profile__section">
          <h2 className="psf-profile__section-title">Visibility window</h2>
          <div className="psf-profile__grid">
            <div className="psf-profile__field">
              <label className="fabric-label">Starts at</label>
              <input
                type="datetime-local"
                className="fabric-input"
                value={form.starts_at}
                onChange={(e) => set("starts_at", e.target.value)}
                disabled={!canEdit}
              />
            </div>
            <div className="psf-profile__field">
              <label className="fabric-label">Ends at</label>
              <input
                type="datetime-local"
                className="fabric-input"
                value={form.ends_at}
                onChange={(e) => set("ends_at", e.target.value)}
                disabled={!canEdit}
              />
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
                disabled={!canEdit}
              />
            </div>
          </div>
        </section>

        <section className="psf-profile__section psf-publish-panel">
          <h2 className="psf-profile__section-title">Publication</h2>
          <div className="psf-publish-panel__status">
            Current status:{" "}
            <span
              className={`psf-staff__status psf-staff__status--${STATUS_VARIANT[a.status]}`}
            >
              {a.status}
            </span>
          </div>
          <div className="psf-publish-panel__actions">
            {a.status === "draft" && (
              <button
                type="button"
                className="psf-publish-panel__publish-btn"
                disabled={transitioning || !canEdit}
                onClick={() => transitionTo("published")}
              >
                ✓ Publish
              </button>
            )}
            {a.status === "published" && (
              <button
                type="button"
                className="fabric-button fabric-button--ghost"
                disabled={transitioning || !canEdit}
                onClick={() => transitionTo("hidden")}
              >
                Hide
              </button>
            )}
            {a.status === "hidden" && (
              <button
                type="button"
                className="psf-publish-panel__publish-btn"
                disabled={transitioning || !canEdit}
                onClick={() => transitionTo("published")}
              >
                ✓ Re-publish
              </button>
            )}
            {a.status !== "archived" && (
              <button
                type="button"
                className="fabric-button fabric-button--danger"
                disabled={transitioning || !canEdit}
                onClick={() => transitionTo("archived")}
              >
                Archive
              </button>
            )}
          </div>
        </section>

        {a.status === "draft" && canEdit && (
          <section
            className="psf-profile__section"
            style={{ borderLeft: "3px solid var(--fabric-red-500)" }}
          >
            <h2 className="psf-profile__section-title">Danger zone</h2>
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
            href="/dashboard/content/announcements"
            className="fabric-button fabric-button--ghost"
          >
            Back to list
          </Link>
          <button
            type="submit"
            className="psf-auth__submit"
            disabled={saving || !canEdit}
            style={{ maxWidth: "200px" }}
          >
            {saving ? "Saving…" : "Save changes"}
          </button>
        </div>
      </form>
    </div>
  );
}

function PreviewBar({ form, layout, iconUrl }) {
  const daysLeft = form.countdown_target_at
    ? Math.max(
        0,
        Math.ceil(
          (new Date(form.countdown_target_at) - new Date()) /
            (1000 * 60 * 60 * 24),
        ),
      )
    : null;

  if (layout === "compact_3zone") {
    return (
      <div
        style={{
          background: form.background_color,
          color: form.text_color,
          padding: "12px 24px",
          borderRadius: "var(--fabric-radius)",
          display: "grid",
          gridTemplateColumns: "auto 1fr auto 1fr auto",
          gap: "16px",
          alignItems: "center",
        }}
      >
        {iconUrl ? (
          <img
            src={iconUrl}
            alt=""
            style={{ width: 32, height: 32, objectFit: "contain" }}
          />
        ) : (
          <span style={{ fontSize: "1.5em" }}>🕯️</span>
        )}
        <div>
          <div style={{ fontStyle: "italic", fontSize: "1.1em" }}>
            {form.title_en || "(title)"}
          </div>
          <div
            style={{ fontSize: "0.7em", letterSpacing: "0.1em", opacity: 0.85 }}
          >
            {form.subtitle_en || ""}
          </div>
        </div>
        {daysLeft !== null && (
          <div style={{ textAlign: "center" }}>
            <div
              style={{
                fontSize: "1.6em",
                fontWeight: 700,
                color: form.accent_color,
                lineHeight: 1,
              }}
            >
              {daysLeft}
            </div>
            <div
              style={{
                fontSize: "0.65em",
                letterSpacing: "0.15em",
                opacity: 0.85,
              }}
            >
              {form.countdown_label_en}
            </div>
          </div>
        )}
        <div
          style={{
            fontStyle: "italic",
            fontSize: "0.95em",
            opacity: 0.9,
            textAlign: "right",
          }}
        >
          {form.tagline_en || ""}
        </div>
        {form.cta_url && form.cta_label_en && (
          <span
            style={{
              background: form.accent_color,
              color: form.text_color,
              padding: "4px 12px",
              borderRadius: 999,
              fontSize: "0.8em",
              fontWeight: 600,
            }}
          >
            {form.cta_label_en} →
          </span>
        )}
      </div>
    );
  }
  return (
    <div
      style={{
        background: form.background_color,
        color: form.text_color,
        padding: "10px 24px",
        borderRadius: "var(--fabric-radius)",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: "16px",
      }}
    >
      <div style={{ fontWeight: 600 }}>
        {iconUrl ? (
          <img
            src={iconUrl}
            alt=""
            style={{
              width: 24,
              height: 24,
              verticalAlign: "middle",
              marginRight: 8,
            }}
          />
        ) : (
          "🕯️"
        )}
        {form.title_en} {form.subtitle_en && <>· {form.subtitle_en}</>}
        {daysLeft !== null && (
          <>
            {" "}
            — {daysLeft} {form.countdown_label_en.toLowerCase()}
          </>
        )}
      </div>
      {form.cta_url && form.cta_label_en && (
        <span
          style={{
            background: form.accent_color,
            color: form.text_color,
            padding: "4px 14px",
            borderRadius: 999,
            fontSize: "0.85em",
            fontWeight: 600,
          }}
        >
          {form.cta_label_en} →
        </span>
      )}
    </div>
  );
}
