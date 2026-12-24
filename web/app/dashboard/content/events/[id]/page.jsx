"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import ProgrammeEditor from "@/components/events/ProgrammeEditor";
import FeedbackFormEditor from "@/components/events/FeedbackFormEditor";
import MarkdownEditor from "@/components/forms/MarkdownEditor";
import { useAuth } from "@/lib/auth/context";
import {
  getEvent,
  updateEvent,
  changeEventStatus,
  uploadEventCover,
  deleteEvent,
  toLocalInput,
} from "@/lib/events/api";
import EventSetup from "@/components/events/EventSetup";
import CoverPicker from "@/components/forms/CoverPicker";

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
        subtitle_en: data.subtitle_en || "",
        subtitle_fr: data.subtitle_fr || "",
        subtitle_rw: data.subtitle_rw || "",
        organisers: data.organisers || "",
        date_tbc: Boolean(data.date_tbc),
        location_address: data.location_address || "",
        starts_at: toLocalInput(data.starts_at),
        ends_at: toLocalInput(data.ends_at),
        is_all_day: Boolean(data.is_all_day),
        registration_required: Boolean(data.registration_required),
        reg_mode: data.registration?.mode || (data.registration_url ? "external" : "none"),
        reg_fields: [...(data.registration?.fields || []), "", "", ""].slice(0, 3),
        reg_open: data.registration?.open !== false,
        programme: Array.isArray(data.programme) ? data.programme : [],
        feedback_form: data.feedback_form || {},
        registration_deadline: toLocalInput(data.registration_deadline),
        registration_url: data.registration_url || "",
        contact_email: data.contact_email || "",
        contact_phone: data.contact_phone || "",
        attendee_capacity: data.attendee_capacity || "",
        is_featured: Boolean(data.is_featured),
        ai_indexable: data.ai_indexable !== false,
        is_publicly_visible: data.is_publicly_visible !== false,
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
      const { reg_mode, reg_fields, reg_open, ...rest } = form;
      const payload = { ...rest, registration: { mode: reg_mode, fields: reg_fields.filter((f) => f.trim()), open: reg_open } };
      payload.programme = (rest.programme || []).filter((r) => r.date && (r.title || "").trim());
      if (JSON.stringify(payload.programme) === JSON.stringify(ev?.programme || [])) delete payload.programme;   // unchanged
      if (payload.feedback_form) payload.feedback_form = { ...payload.feedback_form, extra: (payload.feedback_form.extra || []).filter((q) => (q.q || "").trim()) };
      if (JSON.stringify(payload.feedback_form) === JSON.stringify(ev?.feedback_form || {})) delete payload.feedback_form;
      if (payload.starts_at && payload.ends_at && new Date(payload.ends_at) < new Date(payload.starts_at)) {
        const e = new Date(payload.ends_at), st = new Date(payload.starts_at);
        const f = (d) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
        throw new Error(`Ends (${f(e)}) is before Starts (${f(st)}). Change the year of Ends (probably ${st.getFullYear() + (e.getMonth() < st.getMonth() ? 1 : 0)}), then save.`);
      }
      if (ev.slug_locked || payload.slug === ev.slug) delete payload.slug;
      Object.keys(payload).forEach((k) => {
        if (payload[k] === "") payload[k] = null;
      });
      if (payload.registration_deadline) payload.registration_deadline = new Date(payload.registration_deadline).toISOString();
      if (payload.starts_at)
        payload.starts_at = new Date(payload.starts_at).toISOString();
      if (payload.ends_at)
        payload.ends_at = new Date(payload.ends_at).toISOString();
      if (payload.attendee_capacity)
        payload.attendee_capacity = parseInt(payload.attendee_capacity);
      const updated = await updateEvent(accessToken, id, payload);
      setEv(updated);
      setForm((f) => ({ ...f, slug: updated.slug }));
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
          <CoverPicker
            src={ev.cover_image_path}
            busy={uploadingCover}
            onChange={(f) => f && handleCoverPick({ target: { files: [f] } })}
            hint="Shown on event cards, at the top of the event page and when the link is shared. Landscape, at least 1200 × 630."
          />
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
            <div className="psf-profile__field" style={{ gridColumn: "1 / -1" }}>
              <label className="fabric-label">Address on the website (slug)</label>
              <input
                className="fabric-input"
                value={form.slug}
                disabled={ev.slug_locked}
                pattern="[a-z0-9]+(-[a-z0-9]+)*"
                title="Lower-case letters, numbers and dashes, e.g. expo-ritf-2026"
                onChange={(e) => set("slug", e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-").replace(/-+/g, "-"))}
              />
              <p className="psf-page__note" style={{ margin: "4px 0 0" }}>
                {ev.slug_locked
                  ? "Locked: the event was published and its link may already be shared."
                  : "psf.org.rw/events/" + (form.slug || "…") + " · set it before publishing: it locks once published."}
              </p>
            </div>
          </div>
        </section>

        <section className="psf-profile__section">
          <h2 className="psf-profile__section-title">Type, theme and where it appears</h2>
          <EventSetup form={form} set={set} token={accessToken} />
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
                onChange={(e) => setForm((f) => ({ ...f, starts_at: e.target.value, date_tbc: false }))}
              />
            </div>
            <div className="psf-profile__field">
              <label className="fabric-label">Ends at</label>
              <input
                type="datetime-local"
                className="fabric-input"
                value={form.ends_at}
                onChange={(e) => setForm((f) => ({ ...f, ends_at: e.target.value, date_tbc: false }))}
              />
              {form.starts_at && form.ends_at && form.ends_at < form.starts_at && (
                <small style={{ color: "#b91c1c", fontWeight: 600 }}>
                  Ends is before Starts: check the year (an expo from December to January ends the next year).
                </small>
              )}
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
              checked={Boolean(form.is_all_day)}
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
          <MarkdownEditor
            values={{ en: form.description_en || "", rw: form.description_rw || "", fr: form.description_fr || "" }}
            onChange={(v) => setForm((f) => ({ ...f, description_en: v.en, description_rw: v.rw, description_fr: v.fr }))}
            minHeight={360}
          />
        </section>

        <section className="psf-profile__section">
          <h2 className="psf-profile__section-title">Programme & line-up</h2>
          <p style={{ margin: "0 0 12px", color: "#64748b", fontSize: 13.5 }}>
            Official opening, artists by day, activities. Keep adding as the line-up grows: visitors see it on the event page
            and on Exhibitions.{ev?.programme_updated_at ? ` Last saved ${new Date(ev.programme_updated_at).toLocaleString("en-GB")}.` : ""}
          </p>
          <ProgrammeEditor value={form.programme} startDate={form.starts_at} onChange={(v) => set("programme", v)} eventId={id} token={accessToken} />
        </section>

        {["exhibition", "ritf_expo"].includes(form.event_type) && (
          <section className="psf-profile__section">
            <h2 className="psf-profile__section-title">Feedback survey (exhibitions)</h2>
            <p style={{ margin: "0 0 12px", color: "#64748b", fontSize: 13.5 }}>
              Visitors and exhibitors answer it on the event page. Other events (NBF, forums) keep the short feedback form.
            </p>
            <FeedbackFormEditor value={form.feedback_form} onChange={(v) => set("feedback_form", v)} />
          </section>
        )}

        <section className="psf-profile__section">
          <h2 className="psf-profile__section-title">Registration</h2>
          <div className="psf-profile__grid">
            <div className="psf-profile__field">
              <label className="fabric-label" htmlFor="ev-reg-mode">How do people register?</label>
              <select id="ev-reg-mode" className="fabric-input" value={form.reg_mode} onChange={(e) => set("reg_mode", e.target.value)}>
                <option value="none">No registration</option>
                <option value="self">PSF form on this website (with QR code)</option>
                <option value="external">External link (Google Form, partner site…)</option>
              </select>
            </div>
            {form.reg_mode === "external" && (
              <div className="psf-profile__field">
                <label className="fabric-label" htmlFor="ev-reg-url">Registration link</label>
                <input id="ev-reg-url" type="url" className="fabric-input" value={form.registration_url} placeholder="https://forms.gle/…"
                  onChange={(e) => set("registration_url", e.target.value)} />
              </div>
            )}
            {form.reg_mode === "self" && (
              <>
                <div className="psf-profile__field">
                  <label className="fabric-label" htmlFor="ev-cap">Places (empty = no limit)</label>
                  <input id="ev-cap" type="number" min="1" className="fabric-input" value={form.attendee_capacity}
                    onChange={(e) => set("attendee_capacity", e.target.value)} />
                </div>
                <div className="psf-profile__field">
                  <label className="fabric-label" htmlFor="ev-dl">Closes on (optional)</label>
                  <input id="ev-dl" type="datetime-local" className="fabric-input" value={form.registration_deadline}
                    onChange={(e) => set("registration_deadline", e.target.value)} />
                </div>
                <div className="psf-profile__field" style={{ gridColumn: "1 / -1" }}>
                  <label className="fabric-label">Extra questions (optional, up to 3)</label>
                  <div style={{ display: "grid", gap: 8, gridTemplateColumns: "repeat(3, minmax(0, 1fr))" }}>
                    {form.reg_fields.map((f, i) => (
                      <input key={i} className="fabric-input" maxLength={60} value={f} placeholder={["e.g. Position", "e.g. Sector", "e.g. Session"][i]}
                        onChange={(e) => set("reg_fields", form.reg_fields.map((x, j) => (j === i ? e.target.value : x)))} />
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>
          {form.reg_mode === "self" && (
            <>
              <label className="psf-check" style={{ marginTop: "var(--fabric-space-3)" }}>
                <input type="checkbox" checked={Boolean(form.reg_open)} onChange={(e) => set("reg_open", e.target.checked)} />
                <span>Registration open</span>
              </label>
              <p className="psf-page__note">
                The form asks name, phone and company (e-mail and address optional). Link and QR code:{" "}
                <span className="psf-staff__mono">psf.org.rw/events/{ev.slug}/register</span>
                {ev.status === "published" && (
                  <> · <Link href={`/dashboard/content/events/${id}/registrations`}>See registrations</Link></>
                )}
              </p>
            </>
          )}
        </section>

        <section className="psf-profile__section">
          <h2 className="psf-profile__section-title">Contact for visitors</h2>
          <div className="psf-profile__grid">
            <div className="psf-profile__field">
              <label className="fabric-label" htmlFor="ev-c-mail">Contact e-mail</label>
              <input id="ev-c-mail" type="email" className="fabric-input" value={form.contact_email} placeholder="optional: can be added later" onChange={(e) => set("contact_email", e.target.value)} />
            </div>
            <div className="psf-profile__field">
              <label className="fabric-label" htmlFor="ev-c-phone">Contact phone</label>
              <input id="ev-c-phone" type="tel" maxLength={40} className="fabric-input" value={form.contact_phone} placeholder="+250 7xx xxx xxx" onChange={(e) => set("contact_phone", e.target.value)} />
            </div>
          </div>
          <p className="psf-page__note">Optional, can be added later. Shown on the event card and page only when filled.</p>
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
                checked={Boolean(form.ai_indexable)}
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
                checked={Boolean(form.is_publicly_visible)}
                onChange={(e) => set("is_publicly_visible", e.target.checked)}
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
