"use client";

import { useState } from "react";
import { api } from "@/lib/api";
import Icon from "@/components/common/Icon";
import "./TradeMission.css";

const EMPTY = {
  registrant_name: "",
  registrant_email: "",
  registrant_phone: "",
  company_name: "",
  job_title: "",
  industry: "",
  is_psf_member: false,
  objectives: "",
};

function errorText(e) {
  const d = e?.body?.detail;
  if (typeof d === "string") return d;
  if (Array.isArray(d)) return d.map((x) => `${x.loc?.at(-1) ?? "field"}: ${x.msg}`).join("; ");
  return "The registration was not sent. Check your connection and try again.";
}

export default function TradeMissionRegisterForm({ slug, token, missionTitle, startOpen = false }) {
  const [open, setOpen] = useState(startOpen);
  const [form, setForm] = useState(EMPTY);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value }));

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setResult(null);
    try {
      const r = await api.registerTradeMissionInterest({ slug, token }, form);
      setResult({ ok: true, text: r.message });
      setForm(EMPTY);
    } catch (err) {
      setResult({ ok: false, text: errorText(err) });
    } finally {
      setBusy(false);
    }
  }

  if (!open) {
    return (
      <button type="button" className="tm-cta" onClick={() => setOpen(true)}>
        Register for this mission <Icon name="arrowRight" size={18} />
      </button>
    );
  }

  if (result?.ok) {
    return (
      <div className="tm-form" role="status">
        <h3>Registration received</h3>
        <p className="tm-form__msg tm-form__msg--ok">{result.text}</p>
      </div>
    );
  }

  return (
    <form className="tm-form" onSubmit={submit}>
      <h3>Register for this mission</h3>
      <p className="tm-form__lead">{missionTitle}</p>
      <label>Full name<input required minLength={2} maxLength={200} autoComplete="name" value={form.registrant_name} onChange={set("registrant_name")} /></label>
      <div className="tm-form__row">
        <label>Email<input required type="email" autoComplete="email" value={form.registrant_email} onChange={set("registrant_email")} /></label>
        <label>Phone <span>(optional)</span><input type="tel" autoComplete="tel" maxLength={50} value={form.registrant_phone} onChange={set("registrant_phone")} /></label>
      </div>
      <div className="tm-form__row">
        <label>Company <span>(optional)</span><input autoComplete="organization" maxLength={200} value={form.company_name} onChange={set("company_name")} /></label>
        <label>Job title <span>(optional)</span><input autoComplete="organization-title" maxLength={150} value={form.job_title} onChange={set("job_title")} /></label>
      </div>
      <label>Industry <span>(optional)</span><input maxLength={100} value={form.industry} onChange={set("industry")} /></label>
      <label>What do you want from this mission? <span>(optional)</span><textarea maxLength={3000} value={form.objectives} onChange={set("objectives")} /></label>
      <label className="tm-check"><input type="checkbox" checked={form.is_psf_member} onChange={set("is_psf_member")} />I am a PSF member</label>
      {result && <p className="tm-form__msg tm-form__msg--err" role="alert">{result.text}</p>}
      <button type="submit" className="tm-cta" disabled={busy}>{busy ? "Sending…" : "Send registration"}</button>
    </form>
  );
}
