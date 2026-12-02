"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth/context";
import { createEvent, uploadEventCover } from "@/lib/events/api";
import MultilangInput from "@/components/forms/MultilangInput";
import CoverPicker from "@/components/forms/CoverPicker";
import EventSetup from "@/components/events/EventSetup";

function slugify(s) {
  return (s || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 200);
}

const START = {
  slug: "", event_type: "exhibition", series: "", subtitle_en: "", subtitle_fr: "", subtitle_rw: "", organisers: "",
  date_tbc: false, starts_at: "", ends_at: "", location_name: "", location_address: "", contact_email: "", contact_phone: "",
  registration_url: "", is_featured: false, is_publicly_visible: true,
};

export default function NewEventPage() {
  const router = useRouter();
  const { accessToken } = useAuth();
  const [form, setForm] = useState(START);
  const [title, setTitle] = useState({ en: "", rw: "", fr: "" });
  const [description, setDescription] = useState({ en: "", rw: "", fr: "" });
  const [slugTouched, setSlugTouched] = useState(false);
  const [cover, setCover] = useState(null);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState(null);
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  useEffect(() => {
    if (!slugTouched) set("slug", slugify(title.en));
  }, [title.en, slugTouched]);

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);
    if (!form.starts_at) { setError("Give the start date (any day of the month if the exact dates are not fixed yet)."); return; }
    if (form.ends_at && new Date(form.ends_at) < new Date(form.starts_at)) { setError("The end is before the start."); return; }
    setCreating(true);
    try {
      const payload = { ...form, title_en: title.en, title_rw: title.rw || null, title_fr: title.fr || null,
        description_en: description.en || null, description_rw: description.rw || null, description_fr: description.fr || null };
      Object.keys(payload).forEach((k) => { if (payload[k] === "") payload[k] = null; });
      payload.slug = form.slug;
      payload.starts_at = new Date(form.starts_at).toISOString();
      payload.ends_at = form.ends_at ? new Date(form.ends_at).toISOString() : null;
      const created = await createEvent(accessToken, payload);
      if (cover) {
        try { await uploadEventCover(accessToken, created.event_id, cover); } catch { /* shown on the edit page: no cover yet */ }
      }
      router.push(`/dashboard/content/events/${created.event_id}`);
    } catch (err) {
      setError(err.body?.detail || err.message);
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="psf-page">
      <div className="psf-page__header">
        <h1 className="psf-page__title">New event</h1>
        <p className="psf-page__lead">Saved as a draft. Check it on the next page, then Publish.</p>
      </div>
      {error && <div className="psf-auth__alert psf-auth__alert--error">{error}</div>}
      <form onSubmit={handleSubmit}>
        <section className="psf-profile__section">
          <h2 className="psf-profile__section-title">Name</h2>
          <MultilangInput label="Title" values={title} onChange={setTitle} required />
          <div className="psf-profile__field" style={{ marginTop: "var(--fabric-space-3)" }}>
            <label className="fabric-label" htmlFor="ev-slug">Web address *</label>
            <input id="ev-slug" className="fabric-input" value={form.slug} required pattern="[a-z0-9-]+"
              onChange={(e) => { setSlugTouched(true); set("slug", e.target.value); }} />
            <div className="psf-page__note">psf.org.rw/events/{form.slug || "…"} · lowercase letters, digits and hyphens</div>
          </div>
        </section>

        <section className="psf-profile__section">
          <h2 className="psf-profile__section-title">Type, theme and where it appears</h2>
          <EventSetup form={form} set={set} token={accessToken} />
        </section>

        <section className="psf-profile__section">
          <h2 className="psf-profile__section-title">When and where</h2>
          <div className="psf-profile__grid">
            <div className="psf-profile__field">
              <label className="fabric-label" htmlFor="ev-start">Starts *</label>
              <input id="ev-start" type="datetime-local" className="fabric-input" value={form.starts_at} onChange={(e) => set("starts_at", e.target.value)} required />
              <div className="psf-page__note">Leave the time at 00:00 if no time is announced: the site then shows the date only.</div>
            </div>
            <div className="psf-profile__field">
              <label className="fabric-label" htmlFor="ev-end">Ends</label>
              <input id="ev-end" type="datetime-local" className="fabric-input" value={form.ends_at} min={form.starts_at || undefined} onChange={(e) => set("ends_at", e.target.value)} />
              <div className="psf-page__note">For an expo, the last day. Empty = one day.</div>
            </div>
            <div className="psf-profile__field">
              <label className="fabric-label" htmlFor="ev-venue">Venue</label>
              <input id="ev-venue" className="fabric-input" value={form.location_name} placeholder="e.g. Kigali Serena Hotel" onChange={(e) => set("location_name", e.target.value)} />
            </div>
            <div className="psf-profile__field">
              <label className="fabric-label" htmlFor="ev-addr">Town / address</label>
              <input id="ev-addr" className="fabric-input" value={form.location_address} placeholder="e.g. Kigali" onChange={(e) => set("location_address", e.target.value)} />
            </div>
          </div>
        </section>

        <section className="psf-profile__section">
          <h2 className="psf-profile__section-title">Picture</h2>
          <CoverPicker file={cover} onChange={setCover} hint="Shown on event cards, at the top of the event page and when the link is shared. Landscape, at least 1200 × 630." />
        </section>

        <section className="psf-profile__section">
          <h2 className="psf-profile__section-title">Short description</h2>
          <MultilangInput label="Description" type="textarea" rows={4} values={description} onChange={setDescription} />
          <div className="psf-page__note">The full programme (with pictures and links) is written on the next page, in “Body”.</div>
        </section>

        <section className="psf-profile__section">
          <h2 className="psf-profile__section-title">Registration and contact</h2>
          <div className="psf-profile__grid">
            <div className="psf-profile__field">
              <label className="fabric-label" htmlFor="ev-reg">Registration link</label>
              <input id="ev-reg" type="url" className="fabric-input" value={form.registration_url} placeholder="https://…" onChange={(e) => set("registration_url", e.target.value)} />
            </div>
            <div className="psf-profile__field">
              <label className="fabric-label" htmlFor="ev-mail">Contact e-mail</label>
              <input id="ev-mail" type="email" className="fabric-input" value={form.contact_email} placeholder="events@psf.org.rw" onChange={(e) => set("contact_email", e.target.value)} />
            </div>
            <div className="psf-profile__field">
              <label className="fabric-label" htmlFor="ev-phone">Contact phone</label>
              <input id="ev-phone" type="tel" maxLength={40} className="fabric-input" value={form.contact_phone} placeholder="+250 7xx xxx xxx" onChange={(e) => set("contact_phone", e.target.value)} />
            </div>
          </div>
          <div style={{ display: "grid", gap: 10, marginTop: "var(--fabric-space-3)" }}>
            <label className="psf-check"><input type="checkbox" checked={form.is_featured} onChange={(e) => set("is_featured", e.target.checked)} /><span>Featured (shown first on the Events page)</span></label>
            <label className="psf-check"><input type="checkbox" checked={form.is_publicly_visible} onChange={(e) => set("is_publicly_visible", e.target.checked)} /><span>Visible to the public when published</span></label>
          </div>
        </section>

        <div className="psf-profile__actions">
          <Link href="/dashboard/content/events" className="fabric-button fabric-button--ghost">Cancel</Link>
          <button type="submit" className="psf-auth__submit" disabled={creating} style={{ maxWidth: 220 }}>
            {creating ? "Creating…" : "Create as draft"}
          </button>
        </div>
      </form>
    </div>
  );
}
