"use client";
import { useState } from "react";
import Icon from "@/components/common/Icon";
import { api } from "@/lib/api";
import "./RegisterForm.css";

/** GUIDE-029: PSF's own short registration form: name, phone, company (+ e-mail, address, up to 3 extra fields). */
export default function RegisterForm({ slug, form }) {
  const [v, setV] = useState({ full_name: "", phone: "", email: "", company: "", address: "", website: "" });
  const [extra, setExtra] = useState({});
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(null);
  const [err, setErr] = useState(null);
  const set = (k) => (e) => setV((o) => ({ ...o, [k]: e.target.value }));

  if (!form?.open) {
    return <div className="regf__closed"><Icon name="info" size={18} /> {form?.closed_reason || "Registration is not open."}</div>;
  }
  if (done) {
    return <div className="regf__done" role="status"><Icon name="check" size={20} /> {done}</div>;
  }

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      const data = await api.registerForEvent(slug, { ...v, email: v.email || null, address: v.address || null, extra });
      setDone(data.message || "Thank you, you are registered.");
    } catch (e2) {
      setErr(typeof e2.body?.detail === "string" ? e2.body.detail : "Please check the form (name, phone, company) and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="regf" onSubmit={submit}>
      <div className="regf__grid">
        <label><span>Full name *</span><input required minLength={3} maxLength={150} value={v.full_name} onChange={set("full_name")} autoComplete="name" /></label>
        <label><span>Phone *</span><input required type="tel" inputMode="tel" minLength={9} maxLength={40} value={v.phone} onChange={set("phone")} placeholder="07XX XXX XXX" autoComplete="tel" /></label>
        <label><span>Company / organisation *</span><input required minLength={2} maxLength={200} value={v.company} onChange={set("company")} autoComplete="organization" /></label>
        <label><span>E-mail <em>(optional)</em></span><input type="email" maxLength={200} value={v.email} onChange={set("email")} autoComplete="email" /></label>
        <label className="regf__wide"><span>Address <em>(optional)</em></span><input maxLength={250} value={v.address} onChange={set("address")} placeholder="District, sector" /></label>
        {(form.fields || []).map((f) => (
          <label key={f} className="regf__wide"><span>{f} <em>(optional)</em></span>
            <input maxLength={300} value={extra[f] || ""} onChange={(e) => setExtra((o) => ({ ...o, [f]: e.target.value }))} />
          </label>
        ))}
        <input className="regf__hp" tabIndex={-1} autoComplete="off" value={v.website} onChange={set("website")} aria-hidden="true" />
      </div>
      {err && <p className="regf__err" role="alert">{err}</p>}
      <button type="submit" className="regf__btn" disabled={busy}>{busy ? "Sending…" : "Register"}</button>
      <p className="regf__note">Your details are used only by PSF to organise this event.</p>
    </form>
  );
}
