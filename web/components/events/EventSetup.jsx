"use client";
// Type, series, organisers and "dates not fixed yet" for an event, plus a live list of the public pages it will
// appear on. Used by the new-event and edit-event pages. `form` holds event_type, series, organisers,
// subtitle_en/_fr/_rw, date_tbc, is_publicly_visible, is_featured; `set(key, value)` changes one of them.
import { useEffect, useMemo, useState } from "react";
import { listEventSeries, saveEventSeries } from "@/lib/events/api";

export const EVENT_TYPES = [
  { value: "exhibition", label: "Exhibition / expo", help: "Trade fairs and provincial expos" },
  { value: "ritf_expo", label: "RITF Expo", help: "Rwanda International Trade Fair" },
  { value: "forum", label: "Business forum", help: "NBF, GBF and similar forums" },
  { value: "conference", label: "Conference", help: "" },
  { value: "workshop", label: "Workshop / training", help: "" },
  { value: "meeting", label: "Meeting", help: "General assemblies, members' meetings" },
  { value: "webinar", label: "Webinar", help: "" },
  { value: "trade_mission", label: "Trade mission", help: "Use Trade missions for registrations" },
  { value: "ceremony", label: "Ceremony", help: "" },
  { value: "other", label: "Other", help: "" },
];
const EXHIBITION = ["exhibition", "ritf_expo"];
const FORUM = ["forum", "gbf"];

function slugify(s) {
  return (s || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 50);
}

export default function EventSetup({ form, set, token }) {
  const [series, setSeries] = useState([]);
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState({ name: "", short_name: "", kind: "exhibition", usual_months: "", usual_venue: "" });
  const [err, setErr] = useState(null);

  useEffect(() => {
    if (!token) return;
    listEventSeries(token).then((d) => setSeries(d.items || [])).catch(() => {});
  }, [token]);

  const current = series.find((s) => s.series_key === (form.series || "").toLowerCase());

  // Picking a series fills the type when it is still the default.
  function pickSeries(key) {
    set("series", key);
    const s = series.find((x) => x.series_key === key);
    if (!s) return;
    if (key === "ritf-expo") set("event_type", "ritf_expo");
    else if (s.kind === "exhibition" && !EXHIBITION.includes(form.event_type)) set("event_type", "exhibition");
    else if (s.kind === "forum" && !FORUM.includes(form.event_type)) set("event_type", "forum");
  }

  async function addSeries() {
    setErr(null);
    const key = slugify(draft.short_name || draft.name);
    if (!draft.name.trim() || !key) { setErr("Give the series a name."); return; }
    try {
      const s = await saveEventSeries(token, { ...draft, series_key: key, short_name: draft.short_name || null,
        usual_months: draft.usual_months || null, usual_venue: draft.usual_venue || null });
      setSeries((x) => [...x, s]);
      setAdding(false);
      setDraft({ name: "", short_name: "", kind: "exhibition", usual_months: "", usual_venue: "" });
      pickSeries(s.series_key);
    } catch (e) { setErr(e.body?.detail || e.message); }
  }

  const places = useMemo(() => {
    if (!form.is_publicly_visible) return ["Nowhere public: “Visible to the public” is off"];
    const out = ["Events → Calendar (while it is upcoming)", "Home page “Upcoming events” (the next 6)"];
    const isExpo = EXHIBITION.includes(form.event_type) || current?.kind === "exhibition";
    const isForum = FORUM.includes(form.event_type) || current?.kind === "forum";
    if (isExpo) out.push("Events → Exhibitions (happening now / coming up / completed)");
    if (isForum) out.push("Events → Business forums");
    if (form.series === "ritf-expo" || form.event_type === "ritf_expo") out.push("Events → RITF Expo page");
    else if (current) out.push(`Events → ${current.short_name || current.name} page`);
    if (form.is_featured) out.push("Events page “Featured” row");
    out.push("Its own page: /events/" + (form.slug || "…"));
    return out;
  }, [form.is_publicly_visible, form.event_type, form.series, form.is_featured, form.slug, current]);

  return (
    <div className="psf-evsetup">
      <div className="psf-profile__grid">
        <div className="psf-profile__field">
          <label className="fabric-label" htmlFor="ev-type">Event type *</label>
          <select id="ev-type" className="fabric-input" value={form.event_type} onChange={(e) => set("event_type", e.target.value)}>
            {EVENT_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
            {form.event_type === "gbf" && <option value="gbf">GBF (old type, choose Business forum)</option>}
          </select>
          <div className="psf-page__note">{EVENT_TYPES.find((t) => t.value === form.event_type)?.help || " "}</div>
        </div>
        <div className="psf-profile__field">
          <label className="fabric-label" htmlFor="ev-series">Recurring event (series)</label>
          <select id="ev-series" className="fabric-input" value={(form.series || "").toLowerCase()} onChange={(e) => pickSeries(e.target.value)}>
            <option value="">None: a one-off event</option>
            {series.map((s) => <option key={s.series_key} value={s.series_key}>{s.name}{s.short_name ? ` (${s.short_name})` : ""}</option>)}
            {form.series && !current && <option value={form.series}>{form.series} (not in the list)</option>}
          </select>
          <button type="button" className="psf-linkbtn" onClick={() => setAdding((a) => !a)}>{adding ? "Cancel" : "+ New recurring event"}</button>
        </div>
      </div>

      {adding && (
        <div className="psf-evsetup__new">
          <div className="psf-profile__grid">
            <div className="psf-profile__field"><label className="fabric-label">Name *</label>
              <input className="fabric-input" value={draft.name} placeholder="e.g. Western Province Expo" onChange={(e) => setDraft({ ...draft, name: e.target.value })} /></div>
            <div className="psf-profile__field"><label className="fabric-label">Short name</label>
              <input className="fabric-input" value={draft.short_name} placeholder="e.g. Western Expo" onChange={(e) => setDraft({ ...draft, short_name: e.target.value })} /></div>
            <div className="psf-profile__field"><label className="fabric-label">Kind</label>
              <select className="fabric-input" value={draft.kind} onChange={(e) => setDraft({ ...draft, kind: e.target.value })}>
                <option value="exhibition">Exhibition</option><option value="forum">Business forum</option><option value="other">Other</option>
              </select></div>
            <div className="psf-profile__field"><label className="fabric-label">Usually held</label>
              <input className="fabric-input" value={draft.usual_months} placeholder="e.g. June to July" onChange={(e) => setDraft({ ...draft, usual_months: e.target.value })} /></div>
            <div className="psf-profile__field" style={{ gridColumn: "1 / -1" }}><label className="fabric-label">Usual venue</label>
              <input className="fabric-input" value={draft.usual_venue} placeholder="e.g. Rubavu" onChange={(e) => setDraft({ ...draft, usual_venue: e.target.value })} /></div>
          </div>
          {err && <div className="psf-auth__alert psf-auth__alert--error">{err}</div>}
          <button type="button" className="fabric-button" onClick={addSeries}>Add and select it</button>
        </div>
      )}

      <div className="psf-profile__grid" style={{ marginTop: "var(--fabric-space-3)" }}>
        <div className="psf-profile__field" style={{ gridColumn: "1 / -1" }}>
          <label className="fabric-label" htmlFor="ev-sub">Theme / subtitle (EN)</label>
          <input id="ev-sub" className="fabric-input" value={form.subtitle_en || ""} maxLength={500}
            placeholder="e.g. Accelerating Investment Opportunities in Key Growth Sectors" onChange={(e) => set("subtitle_en", e.target.value)} />
        </div>
        <div className="psf-profile__field"><label className="fabric-label">Theme / subtitle (FR)</label>
          <input className="fabric-input" value={form.subtitle_fr || ""} maxLength={500} onChange={(e) => set("subtitle_fr", e.target.value)} /></div>
        <div className="psf-profile__field"><label className="fabric-label">Theme / subtitle (RW)</label>
          <input className="fabric-input" value={form.subtitle_rw || ""} maxLength={500} onChange={(e) => set("subtitle_rw", e.target.value)} /></div>
        <div className="psf-profile__field" style={{ gridColumn: "1 / -1" }}>
          <label className="fabric-label" htmlFor="ev-org">Organised by</label>
          <input id="ev-org" className="fabric-input" value={form.organisers || ""} maxLength={300}
            placeholder="e.g. Ministry of Trade and Industry and PSF" onChange={(e) => set("organisers", e.target.value)} />
        </div>
      </div>

      <label className="psf-check" style={{ marginTop: "var(--fabric-space-3)" }}>
        <input type="checkbox" checked={Boolean(form.date_tbc)} onChange={(e) => set("date_tbc", e.target.checked)} />
        <span><strong>Exact dates not fixed yet.</strong> The site shows only the month (e.g. “July 2027 · dates to be confirmed”). Put any day of that month as the start.</span>
      </label>

      <div className="psf-evsetup__where" aria-live="polite">
        <strong>When published, this event appears on:</strong>
        <ul>{places.map((p) => <li key={p}>{p}</li>)}</ul>
      </div>
    </div>
  );
}
