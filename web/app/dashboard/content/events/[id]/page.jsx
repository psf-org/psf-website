"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth/context";
import {
  getEvent,
  updateEvent,
  changeEventStatus,
  uploadEventCover,
  deleteEvent,
} from "@/lib/events/api";

const STATUS_VARIANT = {
  draft: "inactive",
  review: "suspended",
  published: "active",
  archived: "inactive",
};

export default function EditEventPage() {
  const { id } = useParams();
  const router = useRouter();
  const { accessToken, user } = useAuth();

  const [ev, setEv] = useState(null);
  const [form, setForm] = useState(null);
  const [error, setError] = useState(null);
  const [savedAt, setSavedAt] = useState(null);
  const [saving, setSaving] = useState(false);
  const [transitioning, setTransitioning] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);
  const coverRef = useRef(null);

  const privs = user?.privileges || [];
  const canPublish = privs.includes("post_publish");
  const canArchive = privs.includes("post_delete");
  const canDelete = privs.includes("post_delete");

  const load = useCallback(async () => {
    if (!accessToken) return;
    try {
      const data = await getEvent(accessToken, id);
      setEv(data);
      setForm({
        slug: data.slug,
        title_en: data.title_en,
        title_rw: data.title_rw || "",
        title_fr: data.title_fr || "",
        description_en: data.description_en || "",
        description_rw: data.description_rw || "",
        description_fr: data.description_fr || "",
        location_name: data.location_name || "",
        event_type: data.event_type || "other",
        series: data.series || "",
        location_address: data.location_address || "",
        starts_at: data.starts_at ? data.starts_at.slice(0, 16) : "",
        ends_at: data.ends_at ? data.ends_at.slice(0, 16) : "",
        is_all_day: data.is_all_day,
        registration_required: data.registration_required,
        registration_url: data.registration_url || "",
        attendee_capacity: data.attendee_capacity || "",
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
      if (payload.starts_at)
        payload.starts_at = new Date(payload.starts_at).toISOString();
      if (payload.ends_at)
        payload.ends_at = new Date(payload.ends_at).toISOString();
      if (payload.attendee_capacity)
        payload.attendee_capacity = parseInt(payload.attendee_capacity);
      const updated = await updateEvent(accessToken, id, payload);
      setEv(updated);
      setSavedAt(new Date());
    } catch (e) {
      setError(e.body?.detail || e.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleCoverPick(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingCover(true);
    try {
      setEv(await uploadEventCover(accessToken, id, file));
    } catch (e) {
      setError(e.body?.detail || e.message);
    } finally {
      setUploadingCover(false);
      if (coverRef.current) coverRef.current.value = "";
    }
  }

  async function transitionTo(target) {
    if (!confirm(`Transition event to ${target}?`)) return;
    setTransitioning(true);
    try {
      setEv(await changeEventStatus(accessToken, id, target));
    } catch (e) {
      setError(e.body?.detail || e.message);
    } finally {
      setTransitioning(false);
    }
  }

  async function handleDelete() {
    if (
      !confirm(
        "Permanently delete this draft event? Use Archive for published events.",
      )
    )
      return;
    setDeleting(true);
    try {
      await deleteEvent(accessToken, id);
      router.push("/dashboard/content/events");
    } catch (e) {
      setError(e.body?.detail || e.message);
      setDeleting(false);
    }
  }

  if (!ev || !form)
    return (
      <div className="psf-page">
        <p>Loading event…</p>
      </div>
    );

  return (
    <div className="psf-page">
      <div className="psf-page__header">
        <h1 className="psf-page__title">{ev.title_en}</h1>
        <p className="psf-page__lead">
          <span
            className={`psf-staff__status psf-staff__status--${STATUS_VARIANT[ev.status]}`}
          >
            {ev.status}
          </span>
          {" · "}
          <span className="psf-staff__mono">/{ev.slug}</span>
          {" · "}
          {new Date(ev.starts_at).toLocaleString()}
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
        <section className="psf-profile__section">
          <h2 className="psf-profile__section-title">Cover image</h2>
          <div className="psf-cover">
            {ev.cover_image_path ? (
              <div className="psf-cover__preview">
                <img src={ev.cover_image_path} alt="Cover" />
              </div>
            ) : (
              <div className="psf-cover__placeholder">
                <span>No cover image yet</span>
              </div>
            )}
            <div className="psf-cover__actions">
              <input
                ref={coverRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleCoverPick}
                style={{ display: "none" }}
              />
              <button
                type="button"
                className="fabric-button fabric-button--ghost"
                onClick={() => coverRef.current?.click()}
                disabled={uploadingCover}
              >
                {uploadingCover
                  ? "Uploading…"
                  : ev.cover_image_path
                    ? "Replace cover"
                    : "Upload cover"}
              </button>
              <p className="psf-page__note">
                JPEG / PNG / WebP. Resized to 1920×1080 max.
              </p>
            </div>
          </div>
        </section>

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
          </div>
        </section>

        <section className="psf-profile__section">
          <h2 className="psf-profile__section-title">Type & series</h2>
          <div className="psf-profile__grid">
            <div className="psf-profile__field">
              <label className="fabric-label">Event type *</label>
              <select
                className="fabric-input"
                value={form.event_type}
                onChange={(e) => set("event_type", e.target.value)}
              >
                <option value="exhibition">Exhibition</option>
                <option value="ritf_expo">RITF Expo</option>
                <option value="gbf">GBF</option>
                <option value="conference">Conference</option>
                <option value="workshop">Workshop</option>
                <option value="webinar">Webinar</option>
                <option value="trade_mission">Trade Mission</option>
                <option value="ceremony">Ceremony</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div className="psf-profile__field">
              <label className="fabric-label">Series (optional)</label>
              <input
                className="fabric-input"
                value={form.series}
                onChange={(e) => set("series", e.target.value)}
                placeholder="e.g. ritf-2026"
              />
            </div>
          </div>
        </section>

        <section className="psf-profile__section">
          <h2 className="psf-profile__section-title">When</h2>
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
          <label
            style={{
              display: "flex",
              alignItems: "center",
              gap: "var(--fabric-space-2)",
              cursor: "pointer",
              marginTop: "var(--fabric-space-3)",
            }}
          >
            <input
              type="checkbox"
              checked={form.is_all_day}
              onChange={(e) => set("is_all_day", e.target.checked)}
            />{" "}
            All-day event
          </label>
        </section>

        <section className="psf-profile__section">
          <h2 className="psf-profile__section-title">Where</h2>
          <div className="psf-profile__grid">
            <div
              className="psf-profile__field"
              style={{ gridColumn: "1 / -1" }}
            >
              <label className="fabric-label">Venue / location name</label>
              <input
                className="fabric-input"
                value={form.location_name}
                onChange={(e) => set("location_name", e.target.value)}
              />
            </div>
            <div
              className="psf-profile__field"
              style={{ gridColumn: "1 / -1" }}
            >
              <label className="fabric-label">Address</label>
              <input
                className="fabric-input"
                value={form.location_address}
                onChange={(e) => set("location_address", e.target.value)}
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
                rows={4}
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

        <section className="psf-profile__section">
          <h2 className="psf-profile__section-title">Registration</h2>
          <label
            style={{
              display: "flex",
              alignItems: "center",
              gap: "var(--fabric-space-2)",
              cursor: "pointer",
              marginBottom: "var(--fabric-space-3)",
            }}
          >
            <input
              type="checkbox"
              checked={form.registration_required}
              onChange={(e) => set("registration_required", e.target.checked)}
            />{" "}
            Registration required
          </label>
          {form.registration_required && (
            <div className="psf-profile__grid">
              <div className="psf-profile__field">
                <label className="fabric-label">Registration URL</label>
                <input
                  type="url"
                  className="fabric-input"
                  value={form.registration_url}
                  onChange={(e) => set("registration_url", e.target.value)}
                />
              </div>
              <div className="psf-profile__field">
                <label className="fabric-label">Attendee capacity</label>
                <input
                  type="number"
                  min="1"
                  className="fabric-input"
                  value={form.attendee_capacity}
                  onChange={(e) => set("attendee_capacity", e.target.value)}
                />
              </div>
            </div>
          )}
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
              Featured event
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

        <section className="psf-profile__section psf-publish-panel">
          <h2 className="psf-profile__section-title">Publication</h2>
          <div className="psf-publish-panel__status">
            Current status:{" "}
            <span
              className={`psf-staff__status psf-staff__status--${STATUS_VARIANT[ev.status]}`}
            >
              {ev.status}
            </span>
          </div>
          <div className="psf-publish-panel__actions">
            {ev.status === "draft" && (
              <>
                <button
                  type="button"
                  className="fabric-button fabric-button--ghost"
                  disabled={transitioning}
                  onClick={() => transitionTo("review")}
                >
                  Submit for review
                </button>
                {canPublish && (
                  <button
                    type="button"
                    className="psf-publish-panel__publish-btn"
                    disabled={transitioning}
                    onClick={() => transitionTo("published")}
                  >
                    ✓ Publish now
                  </button>
                )}
              </>
            )}
            {ev.status === "review" && (
              <>
                <button
                  type="button"
                  className="fabric-button fabric-button--ghost"
                  disabled={transitioning}
                  onClick={() => transitionTo("draft")}
                >
                  Send back to draft
                </button>
                {canPublish && (
                  <button
                    type="button"
                    className="psf-publish-panel__publish-btn"
                    disabled={transitioning}
                    onClick={() => transitionTo("published")}
                  >
                    ✓ Approve and publish
                  </button>
                )}
              </>
            )}
            {ev.status === "published" && (
              <button
                type="button"
                className="fabric-button fabric-button--ghost"
                disabled={transitioning}
                onClick={() => transitionTo("draft")}
              >
                Un-publish (back to draft)
              </button>
            )}
            {ev.status !== "archived" && canArchive && (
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

        {ev.status === "draft" && canDelete && (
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
            href="/dashboard/content/events"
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
