"use client";

import { useState } from "react";
import { SITE } from "@/config/site";

const BASE = `${(SITE.apiBase || "").replace(/\/$/, "")}/api/v1/public/trade-missions`;

export default function RegisterInterest({ missionSlug }) {
  const [form, setForm] = useState({
    company_name: "",
    contact_name: "",
    phone: "",
    email: "",
    notes: "",
  });
  const [state, setState] = useState({
    sending: false,
    done: false,
    error: null,
  });

  function set(k, v) {
    setForm((f) => ({ ...f, [k]: v }));
  }

  async function submit(e) {
    e.preventDefault();
    setState({ sending: true, done: false, error: null });
    try {
      const res = await fetch(`${BASE}/${missionSlug}/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          company_name: form.company_name.trim(),
          contact_name: form.contact_name.trim(),
          phone: form.phone.trim(),
          email: form.email.trim() || null,
          notes: form.notes.trim() || null,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const msg =
          typeof data.detail === "string"
            ? data.detail
            : Array.isArray(data.detail)
              ? data.detail.map((d) => d.msg).join(", ")
              : "Could not register. Please try again.";
        throw new Error(msg);
      }
      setState({ sending: false, done: true, error: null });
    } catch (err) {
      setState({ sending: false, done: false, error: err.message });
    }
  }

  if (state.done) {
    return (
      <div className="tmreg tmreg--ok">
        <h3>You're registered</h3>
        <p>
          PSF has received your interest and will contact you with the next
          steps.
        </p>
      </div>
    );
  }

  return (
    <form className="tmreg" onSubmit={submit}>
      <h3>Register your interest</h3>
      <p className="tmreg__lead">
        Tell us about your business and we'll be in touch.
      </p>

      <div className="tmreg__row">
        <label>
          <span>Company / organisation *</span>
          <input
            value={form.company_name}
            onChange={(e) => set("company_name", e.target.value)}
            required
          />
        </label>
        <label>
          <span>Your name *</span>
          <input
            value={form.contact_name}
            onChange={(e) => set("contact_name", e.target.value)}
            required
          />
        </label>
      </div>
      <div className="tmreg__row">
        <label>
          <span>Phone *</span>
          <input
            value={form.phone}
            onChange={(e) => set("phone", e.target.value)}
            placeholder="+250…"
            required
          />
        </label>
        <label>
          <span>Email</span>
          <input
            type="email"
            value={form.email}
            onChange={(e) => set("email", e.target.value)}
          />
        </label>
      </div>
      <label>
        <span>Anything we should know?</span>
        <textarea
          rows={3}
          value={form.notes}
          onChange={(e) => set("notes", e.target.value)}
        />
      </label>

      {state.error && <div className="tmreg__error">{state.error}</div>}

      <button type="submit" disabled={state.sending}>
        {state.sending ? "Sending…" : "Register interest"}
      </button>
    </form>
  );
}
