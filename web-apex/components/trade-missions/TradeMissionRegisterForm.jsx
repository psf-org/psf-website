"use client";
// Trade-mission application (GUIDE-022). The fields come from the mission (the organiser chooses, renames and adds
// them in the dashboard); the standard form is used when nothing was changed.
import { useMemo, useState } from "react";
import { api } from "@/lib/api";
import Icon from "@/components/common/Icon";
import "./TradeMission.css";

const BUILTIN = new Set(["registrant_name", "registrant_email", "registrant_phone", "company_name", "job_title", "industry", "is_psf_member", "objectives"]);
const FALLBACK = [
  { key: "registrant_name", label: "Full name", type: "text", required: true },
  { key: "registrant_email", label: "E-mail", type: "email", required: true },
  { key: "registrant_phone", label: "Phone", type: "tel" },
  { key: "company_name", label: "Business name", type: "text" },
  { key: "objectives", label: "What do you want from this mission?", type: "textarea" },
];
const AUTO = { registrant_name: "name", registrant_email: "email", registrant_phone: "tel", company_name: "organization", job_title: "organization-title", website: "url" };
const WIDE = new Set(["textarea", "multiselect"]);

function errorText(e) {
  const d = e?.body?.detail;
  if (typeof d === "string") return d;
  if (Array.isArray(d)) return d.map((x) => `${x.loc?.at(-1) ?? "field"}: ${x.msg}`).join("; ");
  return "The application was not sent. Check your connection and try again.";
}

export default function TradeMissionRegisterForm({ slug, token, missionTitle, fields: given, startOpen = false }) {
  const fields = useMemo(() => (given?.length ? given : FALLBACK), [given]);
  const empty = useMemo(() => Object.fromEntries(fields.map((f) => [f.key, f.type === "checkbox" ? false : f.type === "multiselect" ? [] : ""])), [fields]);
  const [open, setOpen] = useState(startOpen);
  const [form, setForm] = useState(empty);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const setVal = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  async function submit(e) {
    e.preventDefault();
    const missing = fields.filter((f) => f.required && f.type !== "checkbox" && (Array.isArray(form[f.key]) ? !form[f.key].length : !String(form[f.key] ?? "").trim()));
    if (missing.length) { setResult({ ok: false, text: `Please fill in: ${missing.map((f) => f.label).join(", ")}` }); return; }
    setBusy(true); setResult(null);
    const payload = { answers: {} };
    for (const f of fields) {
      const v = form[f.key];
      if (BUILTIN.has(f.key)) payload[f.key] = typeof v === "string" ? v.trim() || null : v;
      else payload.answers[f.key] = v;
    }
    payload.is_psf_member = !!payload.is_psf_member;
    try {
      const r = await api.registerTradeMissionInterest({ slug, token }, payload);
      setResult({ ok: true, text: r.message });
      setForm(empty);
    } catch (err) {
      setResult({ ok: false, text: errorText(err) });
    } finally { setBusy(false); }
  }

  if (!open) {
    return <button type="button" className="tm-cta" onClick={() => setOpen(true)}>Apply for this mission <Icon name="arrowRight" size={18} /></button>;
  }
  if (result?.ok) {
    return (
      <div className="tm-form tm-form--done" role="status">
        <span className="tm-form__tick" aria-hidden="true">✓</span>
        <h3>Application received</h3>
        <p className="tm-form__msg tm-form__msg--ok">{result.text}</p>
      </div>
    );
  }

  const input = (f) => {
    const v = form[f.key];
    const common = { id: `tmf-${f.key}`, required: f.required, autoComplete: AUTO[f.key] };
    switch (f.type) {
      case "textarea": return <textarea {...common} maxLength={2000} value={v} onChange={(e) => setVal(f.key, e.target.value)} />;
      case "select": return (
        <select {...common} value={v} onChange={(e) => setVal(f.key, e.target.value)}>
          <option value="">Choose…</option>{(f.options || []).map((o) => <option key={o} value={o}>{o}</option>)}
        </select>);
      case "multiselect": return (
        <div className="tm-chips" role="group" aria-labelledby={`tmf-l-${f.key}`}>
          {(f.options || []).map((o) => {
            const on = v.includes(o);
            return <button key={o} type="button" aria-pressed={on} className={on ? "is-on" : ""} onClick={() => setVal(f.key, on ? v.filter((x) => x !== o) : [...v, o])}>{on ? "✓ " : ""}{o}</button>;
          })}
        </div>);
      case "checkbox": return null;
      default: return <input {...common} type={f.type} maxLength={f.type === "number" ? undefined : 300} value={v} onChange={(e) => setVal(f.key, e.target.value)} />;
    }
  };

  return (
    <form className="tm-form" onSubmit={submit} noValidate>
      <h3>Apply for this mission</h3>
      <p className="tm-form__lead">{missionTitle}</p>
      <div className="tm-form__grid">
        {fields.map((f) => f.type === "checkbox" ? (
          <label key={f.key} className="tm-check tm-span"><input type="checkbox" checked={!!form[f.key]} onChange={(e) => setVal(f.key, e.target.checked)} />{f.label}</label>
        ) : (
          <label key={f.key} htmlFor={`tmf-${f.key}`} id={`tmf-l-${f.key}`} className={WIDE.has(f.type) ? "tm-span" : undefined}>
            <span className="tm-form__label">{f.label}{!f.required && <span> (optional)</span>}</span>
            {input(f)}
            {f.help && <small>{f.help}</small>}
          </label>
        ))}
      </div>
      {result && <p className="tm-form__msg tm-form__msg--err" role="alert">{result.text}</p>}
      <button type="submit" className="tm-cta" disabled={busy}>{busy ? "Sending…" : "Send application"}</button>
      <p className="tm-form__fine">Your details go only to the PSF trade-mission team for this mission.</p>
    </form>
  );
}
