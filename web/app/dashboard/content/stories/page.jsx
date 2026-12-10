"use client";

import { useState } from "react";
import { fmtDate, useApi } from "@/lib/api";
import { Alert, Loading, Modal, useLoad } from "@/components/ui/kit";
import Icon from "@/components/ui/Icon";
import { MarkdownField } from "@/components/forms/MarkdownEditor";

const PUBLIC = (process.env.NEXT_PUBLIC_PUBLIC_SITE_URL || "https://psf.org.rw").replace(/\/$/, "");
const CLUSTERS = [["", "No cluster"], ["AGRI", "Agriculture & Livestock"], ["TRADE", "Trade"], ["INDUSTRY", "Industry"], ["SERVICE", "Service"], ["SPECIALIZED", "Specialized"]];
const EMPTY = { slug: "", title_en: "", person_name: "", person_role: "", organization: "", location: "", cluster_code: "", quote_en: "", story_en: "",
  impact: [], cover_image_path: "", person_photo_path: "", video_url: "", status: "draft", is_featured: false };
const slugify = (s) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 120);

function Upload({ label, value, onChange }) {
  const api = useApi();
  const [err, setErr] = useState("");
  const pick = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const form = new FormData();
    form.append("file", file);
    try {
      const r = await api("/api/v1/content/stories/images", { method: "POST", form });
      onChange(r.path);
      setErr("");
    } catch (x) {
      setErr(x.message);
    }
  };
  return (
    <label className="ui-field">{label}
      <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
        {value && <img loading="lazy" decoding="async" src={value} alt="" style={{ width: 64, height: 48, objectFit: "cover", borderRadius: 8 }} />}
        <input type="file" accept="image/jpeg,image/png,image/webp" onChange={pick} />
        {value && <button type="button" className="ui-btn ui-btn--ghost ui-btn--sm" onClick={() => onChange("")}>Remove</button>}
      </div>
      {err && <small style={{ color: "var(--danger)" }}>{err}</small>}
    </label>
  );
}

function Editor({ initial, onClose }) {
  const api = useApi();
  const [f, setF] = useState({ ...EMPTY, ...initial });
  const [err, setErr] = useState("");
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value });
  const save = async (e) => {
    e.preventDefault();
    setErr("");
    const body = Object.fromEntries(Object.entries(f).filter(([k]) => k in EMPTY).map(([k, v]) => [k, v === "" ? null : v]));
    body.impact = f.impact.filter((i) => i.value && i.label);
    body.story_en = f.story_en || "";
    try {
      if (initial.story_id) await api(`/api/v1/content/stories/${initial.story_id}`, { method: "PUT", body });
      else await api("/api/v1/content/stories", { method: "POST", body });
      onClose(true);
    } catch (x) {
      setErr(x.message);
    }
  };
  const setImpact = (i, k, v) => setF({ ...f, impact: f.impact.map((x, j) => (j === i ? { ...x, [k]: v } : x)) });
  return (
    <Modal title={initial.story_id ? "Edit success story" : "New success story"} onClose={() => onClose(false)} wide>
      <form className="ui-form" onSubmit={save}>
        <div className="ui-row">
          <label className="ui-field">Headline<input required minLength={3} maxLength={200} value={f.title_en} onChange={(e) => setF({ ...f, title_en: e.target.value, slug: initial.story_id ? f.slug : slugify(e.target.value) })} placeholder="From a home workshop to exports in the region" /></label>
          <label className="ui-field">Web address<input required pattern="[a-z0-9]+(-[a-z0-9]+)*" value={f.slug} onChange={set("slug")} /></label>
        </div>
        <div className="ui-row">
          <label className="ui-field">Person<input required minLength={2} value={f.person_name} onChange={set("person_name")} /></label>
          <label className="ui-field">Their role<input value={f.person_role || ""} onChange={set("person_role")} placeholder="Founder & CEO" /></label>
          <label className="ui-field">Business<input required minLength={2} value={f.organization} onChange={set("organization")} /></label>
        </div>
        <div className="ui-row">
          <label className="ui-field">Location<input value={f.location || ""} onChange={set("location")} placeholder="Musanze" /></label>
          <label className="ui-field">Cluster<select value={f.cluster_code || ""} onChange={set("cluster_code")}>{CLUSTERS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
          <label className="ui-field">Video (YouTube or Vimeo)<input type="url" value={f.video_url || ""} onChange={set("video_url")} /></label>
        </div>
        <label className="ui-field">Quote <small>10–600 characters, shown on cards and the homepage</small><textarea required minLength={10} maxLength={600} value={f.quote_en} onChange={set("quote_en")} /></label>
        <div className="ui-field">Full story <small>Shown on the story page exactly as in the preview</small><MarkdownField value={f.story_en} onChange={(v) => setF((x) => ({ ...x, story_en: v }))} height={360} /></div>
        <fieldset className="ui-field" style={{ border: 0 }}>Results in numbers <small>up to 4, e.g. “3×” “export volume”</small>
          {f.impact.map((x, i) => (
            <div key={i} className="ui-row" style={{ gridTemplateColumns: "120px 1fr auto" }}>
              <input className="ui-input" maxLength={30} value={x.value} onChange={(e) => setImpact(i, "value", e.target.value)} placeholder="120" />
              <input className="ui-input" maxLength={80} value={x.label} onChange={(e) => setImpact(i, "label", e.target.value)} placeholder="jobs created" />
              <button type="button" className="ui-btn ui-btn--ghost ui-btn--icon" onClick={() => setF({ ...f, impact: f.impact.filter((_, j) => j !== i) })} aria-label="Remove"><Icon name="x" /></button>
            </div>
          ))}
          {f.impact.length < 4 && <div><button type="button" className="ui-btn ui-btn--ghost ui-btn--sm" onClick={() => setF({ ...f, impact: [...f.impact, { value: "", label: "" }] })}><Icon name="plus" /> Add figure</button></div>}
        </fieldset>
        <div className="ui-row">
          <Upload label="Cover photo" value={f.cover_image_path} onChange={(v) => setF({ ...f, cover_image_path: v })} />
          <Upload label="Portrait" value={f.person_photo_path} onChange={(v) => setF({ ...f, person_photo_path: v })} />
        </div>
        <div className="ui-row">
          <label className="ui-field">Status<select value={f.status} onChange={set("status")}><option value="draft">Draft</option><option value="published">Published</option><option value="archived">Archived</option></select></label>
          <label className="ui-check" style={{ alignSelf: "end" }}><input type="checkbox" checked={f.is_featured} onChange={set("is_featured")} />Feature on the homepage</label>
        </div>
        <Alert>{err}</Alert>
        <div className="ui-toolbar"><button className="ui-btn"><Icon name="check" /> Save story</button><button type="button" className="ui-btn ui-btn--ghost" onClick={() => onClose(false)}>Cancel</button></div>
      </form>
    </Modal>
  );
}

export default function Stories() {
  const api = useApi();
  const st = useLoad("/api/v1/content/stories");
  const [edit, setEdit] = useState(null);
  const open = async (s) => setEdit(await api(`/api/v1/content/stories/${s.story_id}`));
  const remove = async (s) => {
    if (!window.confirm(`Delete "${s.title_en}"? This cannot be undone.`)) return;
    await api(`/api/v1/content/stories/${s.story_id}`, { method: "DELETE" });
    st.reload();
  };
  return (
    <div className="ui-page">
      <header className="ui-head">
        <div>
          <span className="ui-kicker">Website content</span>
          <h1>Success stories</h1>
          <p>Stories of members PSF helped grow. They appear on the Success stories page next to approved testimonials, and featured ones on the homepage.</p>
        </div>
        <div className="ui-head__actions"><button className="ui-btn ui-btn--accent" onClick={() => setEdit({})}><Icon name="plus" /> New story</button></div>
      </header>
      <Loading state={st}>
        {(d) => (
          <section className="ui-card ui-card--flush">
            <div className="ui-table-wrap">
              <table className="ui-table">
                <thead><tr><th>Story</th><th>Business</th><th>Status</th><th>Views</th><th>Published</th><th /></tr></thead>
                <tbody>
                  {d.items.map((s) => (
                    <tr key={s.story_id}>
                      <td><b>{s.title_en}</b>{s.is_featured && <span className="ui-badge ui-badge--orange" style={{ marginLeft: 8 }}>Featured</span>}<div className="ui-muted">{s.person_name}</div></td>
                      <td>{s.organization}</td>
                      <td><span className={`ui-badge ${s.status === "published" ? "ui-badge--green" : ""}`}>{s.status}</span></td>
                      <td>{s.view_count}</td>
                      <td>{fmtDate(s.published_at)}</td>
                      <td style={{ whiteSpace: "nowrap" }}>
                        {s.status === "published" && <a className="ui-btn ui-btn--ghost ui-btn--sm" href={`${PUBLIC}/stories/${s.slug}`} target="_blank" rel="noreferrer"><Icon name="external" /></a>}{" "}
                        <button className="ui-btn ui-btn--ghost ui-btn--sm" onClick={() => open(s)}><Icon name="edit" /> Edit</button>{" "}
                        <button className="ui-btn ui-btn--danger ui-btn--sm" onClick={() => remove(s)}><Icon name="trash" /></button>
                      </td>
                    </tr>
                  ))}
                  {!d.items.length && <tr><td colSpan={6} className="ui-empty">No stories yet. Add the first one.</td></tr>}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </Loading>
      {edit && <Editor initial={edit} onClose={(changed) => { setEdit(null); if (changed) st.reload(); }} />}
    </div>
  );
}
