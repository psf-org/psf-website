"use client";

import { useState } from "react";
import { api } from "@/lib/api";
import Button from "@/components/common/Button";
import Icon from "@/components/common/Icon";

const CATEGORIES = [
  { value: "contact", label: "General inquiry" },
  { value: "suggestion", label: "Suggestion / compliment" },
  { value: "complaint", label: "Concern / complaint" },
  { value: "testimonial", label: "Testimonial" },
  { value: "media", label: "Media / press" },
  { value: "partnership", label: "Partnership" },
];

export default function ContactForm() {
  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    organization: "",
    category: "contact",
    subject: "",
    body: "",
  });
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState(null); // "ok" | "err" | null
  const [msg, setMsg] = useState("");

  function update(patch) {
    setForm((f) => ({ ...f, ...patch }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (busy) return;

    if (
      !form.name.trim() ||
      !form.email.trim() ||
      form.body.trim().length < 8
    ) {
      setStatus("err");
      setMsg("Please fill Name, Email, and a Message (at least 8 characters).");
      return;
    }

    setBusy(true);
    setStatus(null);
    setMsg("");
    try {
      await api.submitInbox({
        name: form.name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim() || null,
        organization: form.organization.trim() || null,
        subject: form.subject.trim() || `Contact form: ${form.category}`,
        body: form.body.trim(),
        category: form.category,
        service_category: "general",
        source_url: typeof window !== "undefined" ? window.location.href : null,
      });
      setStatus("ok");
      setMsg("Thanks — we received your message and will respond shortly.");
      setForm({
        name: "",
        email: "",
        phone: "",
        organization: "",
        category: "contact",
        subject: "",
        body: "",
      });
    } catch (err) {
      setStatus("err");
      setMsg(
        err?.body?.detail ||
          err?.message ||
          "Submission failed. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="ct-form" noValidate>
      <div className="ct-form__grid">
        <label className="ct-field">
          <span className="ct-field__label">Name *</span>
          <input
            type="text"
            required
            value={form.name}
            onChange={(e) => update({ name: e.target.value })}
          />
        </label>
        <label className="ct-field">
          <span className="ct-field__label">Email *</span>
          <input
            type="email"
            required
            value={form.email}
            onChange={(e) => update({ email: e.target.value })}
          />
        </label>
        <label className="ct-field">
          <span className="ct-field__label">Phone</span>
          <input
            type="tel"
            value={form.phone}
            onChange={(e) => update({ phone: e.target.value })}
          />
        </label>
        <label className="ct-field">
          <span className="ct-field__label">Organization</span>
          <input
            type="text"
            value={form.organization}
            onChange={(e) => update({ organization: e.target.value })}
          />
        </label>
      </div>

      <label className="ct-field">
        <span className="ct-field__label">Category</span>
        <select
          value={form.category}
          onChange={(e) => update({ category: e.target.value })}
        >
          {CATEGORIES.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
        </select>
      </label>

      <label className="ct-field">
        <span className="ct-field__label">Subject</span>
        <input
          type="text"
          value={form.subject}
          onChange={(e) => update({ subject: e.target.value })}
          placeholder="Short summary (optional)"
        />
      </label>

      <label className="ct-field">
        <span className="ct-field__label">Message *</span>
        <textarea
          rows={6}
          required
          value={form.body}
          onChange={(e) => update({ body: e.target.value })}
          placeholder="Tell us what's on your mind…"
        />
      </label>

      {status === "ok" && (
        <div className="ct-form__msg ct-form__msg--ok">{msg}</div>
      )}
      {status === "err" && (
        <div className="ct-form__msg ct-form__msg--err">{msg}</div>
      )}

      <Button
        variant="primary"
        type="submit"
        size="lg"
        disabled={busy}
        fullWidth
        iconRight={<Icon name="send" size={18} />}
      >
        {busy ? "Sending…" : "Send message"}
      </Button>
    </form>
  );
}
