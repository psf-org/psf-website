"use client";
// Profile details shown only when the visitor asks (GUIDE-021): the office e-mail is not in the page
// until "Show e-mail" is pressed (it is sent encoded, so address harvesters do not read it), and the
// Journey lists roles first, with the years behind "Show dates". Nothing is deleted: one click shows it.
import { useState } from "react";
import Icon from "@/components/common/Icon";
import { api } from "@/lib/api";

// GUIDE-024: e-mails are not published by default. Visitors say who they are and why; the request goes to the
// PSF Inbox and staff decide whether to share the address. The address itself never reaches this page.
export function RequestEmail({ username, name }) {
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ name: "", email: "", organization: "", reason: "", website: "" });
  const [state, setState] = useState({ busy: false, done: "", err: "" });
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value }));
  async function send(e) {
    e.preventDefault();
    setState({ busy: true, done: "", err: "" });
    try {
      const r = await api.requestStaffEmail(username, { ...f, organization: f.organization || null });
      setState({ busy: false, done: r.message, err: "" });
    } catch (x) {
      setState({ busy: false, done: "", err: x.message || "Could not send. Please try again." });
    }
  }
  if (!open) {
    return (
      <button type="button" className="prof__social prof__social--reveal" onClick={() => setOpen(true)}>
        <Icon name="mail" size={18} /> Request e-mail
      </button>
    );
  }
  if (state.done) return <p className="prof__req-done" role="status">{state.done}</p>;
  return (
    <form className="prof__req" onSubmit={send}>
      <p className="prof__req-lead">
        E-mails are not public, to avoid spam. Tell us who you are and why; we will share it or reply.
      </p>
      <input required minLength={2} maxLength={120} placeholder="Your name" value={f.name} onChange={set("name")} autoComplete="name" />
      <input required type="email" maxLength={160} placeholder="Your e-mail" value={f.email} onChange={set("email")} autoComplete="email" />
      <input maxLength={160} placeholder="Organisation (optional)" value={f.organization} onChange={set("organization")} />
      <textarea required minLength={15} maxLength={1500} rows={3} placeholder={`Why do you want to contact ${name}?`} value={f.reason} onChange={set("reason")} />
      <input className="prof__hp" tabIndex={-1} autoComplete="off" aria-hidden="true" value={f.website} onChange={set("website")} />
      {state.err && <p className="prof__req-err" role="alert">{state.err}</p>}
      <div className="prof__req-actions">
        <button type="button" className="prof__req-cancel" onClick={() => setOpen(false)}>Cancel</button>
        <button type="submit" className="prof__req-send" disabled={state.busy}>{state.busy ? "Sending…" : "Send request"}</button>
      </div>
    </form>
  );
}

export function RevealEmail({ encoded, label = "Show e-mail" }) {
  const [email, setEmail] = useState(null);
  if (!encoded) return null;
  if (email) {
    return (
      <a href={`mailto:${email}`} className="prof__social">
        <Icon name="mail" size={18} /> {email}
      </a>
    );
  }
  return (
    <button
      type="button"
      className="prof__social prof__social--reveal"
      onClick={() => {
        try { setEmail(atob(encoded).split("").reverse().join("")); } catch { setEmail(""); }
      }}
    >
      <Icon name="mail" size={18} /> {label}
    </button>
  );
}

function fmtRange(a, b, current) {
  const y = (s) => (s ? new Date(s).getFullYear() : null);
  const from = y(a);
  const to = y(b);
  if (!from) return "";
  return to && !current ? `${from} – ${to}` : `${from} – Present`;
}

export function Journey({ items = [] }) {
  const [dates, setDates] = useState(false);
  if (!items.length) return null;
  const hasDates = items.some((t) => t.started_at);
  return (
    <div className="prof__timeline">
      <div className="prof__tl-top">
        <h2 className="prof__h2">Journey</h2>
        {hasDates && (
          <button type="button" className="prof__tl-toggle" onClick={() => setDates((v) => !v)} aria-pressed={dates}>
            {dates ? "Hide dates" : "Show dates"}
          </button>
        )}
      </div>
      <ul className="prof__tl">
        {items.map((t, i) => (
          <li key={i} className={`prof__tl-item${t.is_current ? " prof__tl-item--current" : ""}`}>
            <span className="prof__tl-dot" />
            <div className="prof__tl-content">
              <div className="prof__tl-head">
                <span className="prof__tl-role">{t.position || "—"}</span>
                {t.is_current && <span className="prof__tl-badge prof__tl-badge--now">Current</span>}
                {t.reason_label && !(t.is_current && t.reason_label === "Current") && <span className="prof__tl-badge">{t.reason_label}</span>}
              </div>
              {t.department && <div className="prof__tl-dept">{t.department}</div>}
              {!dates && t.years && <div className="prof__tl-range">{t.years}</div>}
              {dates && t.started_at && <div className="prof__tl-range">{fmtRange(t.started_at, t.ended_at, t.is_current)}</div>}
              {t.notes && !/user_id/i.test(t.notes) && <div className="prof__tl-notes">{t.notes}</div>}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
