"use client";

import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/lib/auth/context";
import "./trade-missions.css";
import { MarkdownField } from "@/components/forms/MarkdownEditor";

const API = "/api/v1/content/trade-missions";
const PUBLIC_SITE = (process.env.NEXT_PUBLIC_PUBLIC_SITE_URL || "https://psf.org.rw").replace(/\/$/, "");

const VISIBILITY = {
  public: { label: "Public", hint: "Listed on psf.org.rw/trade-missions" },
  link: { label: "Private link", hint: "Not listed. Only people with the link can view and register" },
  hidden: { label: "Hidden", hint: "Nobody outside the dashboard can see it" },
};
const REG_STATUSES = ["interested", "confirmed", "waitlisted", "cancelled"];

const BLANK = {
  mission_code: "", slug: "", title_en: "", summary_en: "", content_en: "",
  destination_country: "", destination_city: "", departure_date: "", return_date: "",
  registration_deadline: "", max_participants: "", registration_url: "",
  status: "draft", is_featured: false, visibility: "hidden",
};

const slugify = (s) => (s || "").toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 120);
const shareUrl = (m) => `${PUBLIC_SITE}/trade-missions/invite/${m.share_token}`;
const publicUrl = (m) => `${PUBLIC_SITE}/trade-missions/${m.slug}`;

function formatError(detail, status) {
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) return detail.map((d) => `${d.loc?.at(-1) ?? "field"}: ${d.msg}`).join("; ");
  return `Request failed (${status})`;
}

function toCsv(rows) {
  const cols = ["registrant_name", "registrant_email", "registrant_phone", "company_name", "job_title", "industry", "is_psf_member", "status", "source", "objectives", "created_at"];
  const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  return [cols.join(","), ...rows.map((r) => cols.map((c) => esc(r[c])).join(","))].join("\r\n");
}

function download(name, text) {
  const url = URL.createObjectURL(new Blob(["﻿" + text], { type: "text/csv;charset=utf-8" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  a.click();
  URL.revokeObjectURL(url);
}

export default function TradeMissionsAdminPage() {
  const { accessToken } = useAuth();
  const [items, setItems] = useState([]);
  const [form, setForm] = useState(null);
  const [regs, setRegs] = useState(null);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [saving, setSaving] = useState(false);

  const call = useCallback(async (path, options = {}) => {
    const res = await fetch(`${API}${path}`, {
      ...options,
      credentials: "include",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}`, ...(options.headers || {}) },
    });
    if (res.status === 204) return null;
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(formatError(data.detail, res.status));
    return data;
  }, [accessToken]);

  const load = useCallback(async () => {
    if (!accessToken) return;
    try {
      setItems(await call(""));
    } catch (e) {
      setError(e.message);
    }
  }, [accessToken, call]);

  useEffect(() => { load(); }, [load]);

  const flash = (text) => { setNotice(text); setTimeout(() => setNotice(null), 4000); };

  function set(k, v) {
    setForm((f) => {
      const next = { ...f, [k]: v };
      if (k === "title_en" && !f.mission_id && (!f.slug || f.slug === slugify(f.title_en))) next.slug = slugify(v);
      return next;
    });
  }

  function payload(f) {
    const p = {};
    const put = (k, v) => { if (v !== "" && v != null) p[k] = typeof v === "string" ? v.trim() : v; };
    ["mission_code", "slug", "title_en", "summary_en", "content_en", "destination_country", "destination_city",
      "departure_date", "return_date", "registration_deadline", "registration_url"].forEach((k) => put(k, f[k]));
    if (f.max_participants !== "") p.max_participants = Number(f.max_participants);
    if (f.mission_id) {
      ["summary_en", "content_en", "destination_city", "registration_deadline", "registration_url"].forEach((k) => { if (f[k] === "") p[k] = null; });
      if (f.max_participants === "") p.max_participants = null;
      delete p.mission_code;
      delete p.slug;
    }
    return { ...p, status: f.status, is_featured: !!f.is_featured, visibility: f.visibility };
  }

  async function submit(e) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      if (form.mission_id) await call(`/${form.mission_id}`, { method: "PATCH", body: JSON.stringify(payload(form)) });
      else await call("", { method: "POST", body: JSON.stringify(payload(form)) });
      flash(form.mission_id ? "Trade mission saved." : "Trade mission created.");
      setForm(null);
      load();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function remove(m) {
    if (!confirm(`Delete "${m.title_en}" and its ${m.registration_count} registrations? This cannot be undone.`)) return;
    try {
      await call(`/${m.mission_id}`, { method: "DELETE" });
      flash("Trade mission deleted.");
      load();
    } catch (e) {
      setError(e.message);
    }
  }

  async function copyLink(m) {
    const url = m.visibility === "public" ? publicUrl(m) : shareUrl(m);
    try {
      await navigator.clipboard.writeText(url);
      flash(`Link copied: ${url}`);
    } catch {
      prompt("Copy this link", url);
    }
  }

  async function rotate(m) {
    if (!confirm("Replace the private link? Anyone with the old link will lose access.")) return;
    try {
      const updated = await call(`/${m.mission_id}/share-link`, { method: "POST" });
      setItems((list) => list.map((x) => (x.mission_id === m.mission_id ? updated : x)));
      flash("New private link created. Share it again with the invited businesses.");
    } catch (e) {
      setError(e.message);
    }
  }

  async function openRegs(m) {
    setError(null);
    try {
      setRegs({ mission: m, rows: await call(`/${m.mission_id}/registrations`) });
    } catch (e) {
      setError(e.message);
    }
  }

  async function setRegStatus(r, status) {
    try {
      const updated = await call(`/${regs.mission.mission_id}/registrations/${r.registration_id}`, { method: "PATCH", body: JSON.stringify({ status }) });
      setRegs((v) => ({ ...v, rows: v.rows.map((x) => (x.registration_id === r.registration_id ? updated : x)) }));
      load();
    } catch (e) {
      setError(e.message);
    }
  }

  function openEdit(m) {
    setError(null);
    setForm({
      ...BLANK, ...Object.fromEntries(Object.keys(BLANK).map((k) => [k, m[k] ?? BLANK[k]])),
      mission_id: m.mission_id,
      max_participants: m.max_participants ?? "",
    });
  }

  return (
    <div className="psf-page">
      <div className="psf-page__header tm-header">
        <div>
          <h1 className="psf-page__title">Trade missions</h1>
          <p className="psf-page__lead">Business delegations. Choose who can see each mission: everyone, only people with the private link, or nobody yet.</p>
        </div>
        <button type="button" className="psf-auth__submit tm-new-btn" onClick={() => { setError(null); setForm({ ...BLANK }); }}>New mission</button>
      </div>

      {error && <div className="psf-auth__alert psf-auth__alert--error" role="alert">{error}</div>}
      {notice && <div className="psf-auth__alert psf-auth__alert--info" role="status">{notice}</div>}

      <section className="psf-profile__section">
        <div className="psf-staff__table-wrap">
          <table className="psf-staff__table">
            <thead>
              <tr><th>Mission</th><th>Dates</th><th>Status</th><th>Who can see it</th><th>Registrations</th><th /></tr>
            </thead>
            <tbody>
              {items.map((m) => (
                <tr key={m.mission_id}>
                  <td><strong>{m.title_en}</strong><div className="psf-page__note">{[m.destination_city, m.destination_country].filter(Boolean).join(", ")}</div></td>
                  <td className="psf-page__note">{m.departure_date} to {m.return_date}</td>
                  <td><span className={`psf-staff__status psf-staff__status--${m.status}`}>{m.status}</span></td>
                  <td><span className={`tm-vis tm-vis--${m.visibility}`}>{VISIBILITY[m.visibility]?.label}</span></td>
                  <td>
                    <button type="button" className="fabric-button fabric-button--ghost" onClick={() => openRegs(m)}>
                      {m.registration_count}{m.max_participants ? ` / ${m.max_participants}` : ""}
                    </button>
                  </td>
                  <td>
                    <div className="tm-actions">
                      {m.visibility !== "hidden" && <button type="button" className="fabric-button fabric-button--ghost" onClick={() => copyLink(m)}>Copy link</button>}
                      {m.visibility === "link" && <button type="button" className="fabric-button fabric-button--ghost" onClick={() => rotate(m)}>New link</button>}
                      <button type="button" className="fabric-button fabric-button--ghost" onClick={() => openEdit(m)}>Edit</button>
                      <button type="button" className="fabric-button fabric-button--danger" onClick={() => remove(m)}>Delete</button>
                    </div>
                  </td>
                </tr>
              ))}
              {items.length === 0 && <tr><td colSpan={6} className="tm-empty">No trade missions yet. Create the first one.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>

      {regs && (
        <div className="tm-modal">
          <div className="tm-modal__box tm-modal__box--wide" onClick={(e) => e.stopPropagation()}>
            <div className="tm-regs__head">
              <h2 className="tm-modal__title">Registrations: {regs.mission.title_en}</h2>
              <button type="button" className="fabric-button fabric-button--ghost" disabled={!regs.rows.length}
                onClick={() => download(`${regs.mission.slug}-registrations.csv`, toCsv(regs.rows))}>Export CSV</button>
            </div>
            <div className="psf-staff__table-wrap">
              <table className="psf-staff__table">
                <thead><tr><th>Name</th><th>Contact</th><th>Company</th><th>Source</th><th>Received</th><th>Status</th></tr></thead>
                <tbody>
                  {regs.rows.map((r) => (
                    <tr key={r.registration_id}>
                      <td><strong>{r.registrant_name}</strong>{r.is_psf_member && <div className="psf-page__note">PSF member</div>}</td>
                      <td><a href={`mailto:${r.registrant_email}`}>{r.registrant_email}</a><div className="psf-page__note">{r.registrant_phone}</div></td>
                      <td>{r.company_name}<div className="psf-page__note">{r.job_title}</div></td>
                      <td className="psf-page__note">{r.source === "private_link" ? "Private link" : "Website"}</td>
                      <td className="psf-page__note">{new Date(r.created_at).toLocaleString("en-GB", { timeZone: "Africa/Kigali" })}</td>
                      <td>
                        <select className="fabric-input" value={r.status} onChange={(e) => setRegStatus(r, e.target.value)}>
                          {REG_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                        </select>
                      </td>
                    </tr>
                  ))}
                  {regs.rows.length === 0 && <tr><td colSpan={6} className="tm-empty">No registrations yet.</td></tr>}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {form && (
        <div className="tm-modal">
          <div className="tm-modal__box" onClick={(e) => e.stopPropagation()}>
            <h2 className="tm-modal__title">{form.mission_id ? "Edit trade mission" : "New trade mission"}</h2>
            <form onSubmit={submit} className="tm-form">
              <div className="tm-grid">
                <div className="tm-field tm-col-2"><label htmlFor="tm-title">Title</label><input id="tm-title" className="fabric-input" value={form.title_en} onChange={(e) => set("title_en", e.target.value)} required minLength={2} /></div>
                <div className="tm-field"><label htmlFor="tm-code">Mission code</label><input id="tm-code" className="fabric-input" value={form.mission_code} onChange={(e) => set("mission_code", e.target.value)} placeholder="TM-2026-KE" pattern="[A-Za-z0-9-]+" disabled={!!form.mission_id} required /></div>
                <div className="tm-field"><label htmlFor="tm-slug">Web address</label><input id="tm-slug" className="fabric-input" value={form.slug} onChange={(e) => set("slug", slugify(e.target.value))} disabled={!!form.mission_id} required /></div>
                <div className="tm-field"><label htmlFor="tm-country">Destination country</label><input id="tm-country" className="fabric-input" value={form.destination_country} onChange={(e) => set("destination_country", e.target.value)} required minLength={2} /></div>
                <div className="tm-field"><label htmlFor="tm-city">Destination city</label><input id="tm-city" className="fabric-input" value={form.destination_city} onChange={(e) => set("destination_city", e.target.value)} /></div>
                <div className="tm-field"><label htmlFor="tm-dep">Departure date</label><input id="tm-dep" type="date" className="fabric-input" value={form.departure_date} onChange={(e) => set("departure_date", e.target.value)} required /></div>
                <div className="tm-field"><label htmlFor="tm-ret">Return date</label><input id="tm-ret" type="date" className="fabric-input" value={form.return_date} min={form.departure_date || undefined} onChange={(e) => set("return_date", e.target.value)} required /></div>
                <div className="tm-field"><label htmlFor="tm-deadline">Registration deadline</label><input id="tm-deadline" type="date" className="fabric-input" value={form.registration_deadline} max={form.return_date || undefined} onChange={(e) => set("registration_deadline", e.target.value)} /></div>
                <div className="tm-field"><label htmlFor="tm-max">Places available</label><input id="tm-max" type="number" min={1} className="fabric-input" value={form.max_participants} onChange={(e) => set("max_participants", e.target.value)} placeholder="No limit" /></div>
                <div className="tm-field tm-col-2"><label htmlFor="tm-sum">Summary</label><input id="tm-sum" className="fabric-input" value={form.summary_en} onChange={(e) => set("summary_en", e.target.value)} placeholder="One line shown in listings" /></div>
                <div className="tm-field tm-col-2"><label htmlFor="tm-body">Description</label><MarkdownField value={form.content_en} onChange={(v) => set("content_en", v)} height={320} /></div>
                <div className="tm-field tm-col-2"><label htmlFor="tm-ext">External registration link</label><input id="tm-ext" type="url" className="fabric-input" value={form.registration_url} onChange={(e) => set("registration_url", e.target.value)} placeholder="Leave blank to use the built-in registration form" /></div>
                <div className="tm-field">
                  <label htmlFor="tm-status">Status</label>
                  <select id="tm-status" className="fabric-input" value={form.status} onChange={(e) => set("status", e.target.value)}>
                    <option value="draft">Draft</option><option value="open">Open for registration</option><option value="closed">Registration closed</option><option value="completed">Completed</option><option value="cancelled">Cancelled</option>
                  </select>
                </div>
                <div className="tm-field">
                  <label htmlFor="tm-vis">Who can see it</label>
                  <select id="tm-vis" className="fabric-input" value={form.visibility} onChange={(e) => set("visibility", e.target.value)}>
                    {Object.entries(VISIBILITY).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                  </select>
                  <small className="psf-page__note">{VISIBILITY[form.visibility].hint}. Drafts are never shown.</small>
                </div>
              </div>
              <label className="tm-check"><input type="checkbox" checked={form.is_featured} onChange={(e) => set("is_featured", e.target.checked)} />Featured</label>
              {error && <div className="psf-auth__alert psf-auth__alert--error" role="alert">{error}</div>}
              <div className="tm-form__actions">
                <button type="button" className="fabric-button fabric-button--ghost" onClick={() => setForm(null)}>Cancel</button>
                <button type="submit" className="psf-auth__submit tm-save-btn" disabled={saving}>{saving ? "Saving…" : "Save mission"}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
