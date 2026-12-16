"use client";
// Step 16 (GUIDE-026): visitors and exhibitors send ideas, praise, problems or questions about an exhibition that is on
// now or coming up. Goes to Dashboard → Exhibition feedback (one tab per exhibition).
import { useState } from "react";
import { api } from "@/lib/api";
import RegisterQR from "./RegisterQR";
import "./ExpoFeedback.css";

const KINDS = [["idea", "Idea"], ["praise", "Praise"], ["problem", "Problem"], ["question", "Question"], ["exhibitor", "I want to exhibit"]];
const EXPO = ["exhibition", "ritf_expo"];

// GUIDE-030: every event gets feedback (expos, NBF, GBF, forums…), plus a QR code people scan at the venue.
export default function ExpoFeedback({ slug, title, phase, eventType, qrUrl }) {
  const expo = !eventType || EXPO.includes(eventType);
  const kinds = expo ? KINDS : KINDS.filter(([k]) => k !== "exhibitor");
  const noun = expo ? "expo" : "event";
  const [f, setF] = useState({ kind: "idea", rating: 0, message: "", name: "", email: "", phone: "", organization: "", role: "visitor", website: "" });
  const [state, setState] = useState(null);
  const [showQr, setShowQr] = useState(false);   // GUIDE-031: hidden by default; staff open it when needed
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  async function send(e) {
    e.preventDefault();
    setState({ busy: true });
    const body = { ...f, rating: f.rating || null, email: f.email || null };
    try {
      const d = await api.sendExpoFeedback(slug, body);
      setState({ ok: d.message });
    } catch (x) { setState({ err: typeof x.body?.detail === "string" ? x.body.detail : "Please check the form (message of at least 5 characters, a valid e-mail) and try again." }); }
  }

  if (state?.ok) return <div className="xf xf--done" id="feedback"><b>✓</b> {state.ok}</div>;
  return (
    <form className="xf" id="feedback" onSubmit={send}>
      <div className="xf__head">
        <div>
          <h2>{phase === "ongoing" ? `You are at the ${noun}? Tell us how it is going` : phase === "past" ? "Were you there? Tell us how it went" : `Help us shape this ${noun}`}</h2>
          <p className="xf__lead">Ideas, praise, problems or questions about <b>{title}</b>. The organising team reads every message.</p>
        </div>
        {qrUrl && (
          <div className="xf__qr">
            {showQr && <RegisterQR url={qrUrl} size={96} label="Scan to give feedback" />}
            <div className="xf__qr-btns">
              <button type="button" onClick={() => setShowQr((v) => !v)}>{showQr ? "Hide QR code" : "Show QR code"}</button>
              <a href={`/events/${slug}/feedback-poster`} target="_blank" rel="noopener">Print A4 poster</a>
            </div>
          </div>
        )}
      </div>
      <div className="xf__kinds" role="radiogroup" aria-label="Type of feedback">
        {kinds.map(([k, l]) => (
          <button type="button" key={k} role="radio" aria-checked={f.kind === k} className={f.kind === k ? "is-on" : ""}
            onClick={() => setF({ ...f, kind: k, role: k === "exhibitor" ? "exhibitor" : f.role })}>{l}</button>
        ))}
      </div>
      {phase !== "upcoming" && (
        <div className="xf__stars" aria-label="Your rating">
          {[1, 2, 3, 4, 5].map((n) => (
            <button type="button" key={n} className={n <= f.rating ? "is-on" : ""} onClick={() => setF({ ...f, rating: n })} aria-label={`${n} star${n > 1 ? "s" : ""}`}>★</button>
          ))}
        </div>
      )}
      <textarea required minLength={5} maxLength={3000} rows={4} placeholder="Your message" value={f.message} onChange={set("message")} />
      <div className="xf__grid">
        <input placeholder="Name (optional)" value={f.name} onChange={set("name")} maxLength={150} />
        <input type="email" placeholder="E-mail (to get an answer)" value={f.email} onChange={set("email")} maxLength={200} />
        <input placeholder="Phone (optional)" value={f.phone} onChange={set("phone")} maxLength={40} />
        <input placeholder="Company / organisation" value={f.organization} onChange={set("organization")} maxLength={200} />
      </div>
      <select value={f.role} onChange={set("role")} aria-label="I am">
        <option value="visitor">{expo ? "I am a visitor" : "I attended / took part"}</option>
        {expo && <option value="exhibitor">I am an exhibitor</option>}
        <option value="partner">I am a partner / sponsor</option><option value="other">Other</option>
      </select>
      <input className="xf__hp" tabIndex={-1} autoComplete="off" value={f.website} onChange={set("website")} aria-hidden="true" />
      {state?.err && <p className="xf__err" role="alert">{state.err}</p>}
      <button className="xf__send" disabled={state?.busy || f.message.trim().length < 5}>{state?.busy ? "Sending…" : "Send feedback"}</button>
    </form>
  );
}
