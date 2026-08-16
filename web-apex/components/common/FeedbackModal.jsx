"use client";

import { useState, useEffect } from "react";
import { useI18n } from "@/lib/i18n-context";
import { api } from "@/lib/api";
import Icon from "./Icon";
import Button from "./Button";
import FeedbackHowTo from "./FeedbackHowTo";
import "./FeedbackModal.css";

export default function FeedbackModal({ open, onClose }) {
  const { t } = useI18n();
  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    organization: "",
    subject: "",
    body: "",
    category: "suggestion",
  });
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState(null);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  useEffect(() => {
    function onKey(e) {
      if (e.key === "Escape") onClose();
    }
    if (open) document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  async function handleSubmit(e) {
    e.preventDefault();
    if (form.body.trim().length < 5) {
      setStatus("err");
      setMsg("Please write a short message (at least 5 characters).");
      return;
    }
    setBusy(true);
    setStatus(null);
    setMsg("");

    const base = {
      name: form.name.trim() || "Anonymous",
      email: form.email.trim() || null,
      phone: form.phone.trim() || null,
      organization: form.organization.trim() || null,
      subject: form.subject.trim() || "Feedback from website",
      body: form.body.trim(),
      service_category: "general",
      source_url: typeof window !== "undefined" ? window.location.href : null,
    };

    try {
      if (form.category === "complaint" || form.category === "suggestion") {
        await api.submitSuggestion({
          ...base,
          is_complaint: form.category === "complaint",
        });
      } else if (form.category === "testimonial") {
        await api.submitTestimonial(base);
      } else {
        // contact / general — needs a reply channel
        if (!base.email && !base.phone) {
          setStatus("err");
          setMsg(
            "For a general inquiry, add an email or phone so we can reply.",
          );
          setBusy(false);
          return;
        }
        await api.submitInbox(base);
      }
      setStatus("ok");
      setMsg("Thanks — we received your message.");
      setForm({
        name: "",
        email: "",
        phone: "",
        organization: "",
        subject: "",
        body: "",
        category: "suggestion",
      });
    } catch (e) {
      setStatus("err");
      setMsg(e.body?.detail || e.message || "Submission failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="fbm-scrim" onClick={onClose} />
      <div
        className="fbm"
        role="dialog"
        aria-modal="true"
        aria-labelledby="fbm-title"
      >
        <button
          type="button"
          className="fbm__close"
          onClick={onClose}
          aria-label={t("common.close")}
        >
          <Icon name="close" size={22} />
        </button>

        <h2 id="fbm-title" className="fbm__title">
          {t("feedback.modalTitle")}
        </h2>
        <p className="fbm__lead">{t("feedback.modalLead")}</p>

        <FeedbackHowTo compact />

        <form onSubmit={handleSubmit} className="fbm__form">
          <div className="fbm__grid">
            <div className="fbm__field">
              <label htmlFor="fbm-name">
                Name <small>(optional)</small>
              </label>
              <input
                id="fbm-name"
                type="text"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Leave blank to stay anonymous"
              />
            </div>
            <div className="fbm__field">
              <label htmlFor="fbm-email">
                Email <small>(optional — for a reply)</small>
              </label>
              <input
                id="fbm-email"
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </div>
            <div className="fbm__field">
              <label htmlFor="fbm-phone">
                Phone <small>(optional)</small>
              </label>
              <input
                id="fbm-phone"
                type="tel"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
            </div>
            <div className="fbm__field">
              <label htmlFor="fbm-org">
                Organization <small>(optional)</small>
              </label>
              <input
                id="fbm-org"
                type="text"
                value={form.organization}
                onChange={(e) =>
                  setForm({ ...form, organization: e.target.value })
                }
              />
            </div>
          </div>

          <div className="fbm__field">
            <label htmlFor="fbm-cat">Category</label>
            <select
              id="fbm-cat"
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
            >
              <option value="suggestion">💡 Suggestion / compliment</option>
              <option value="complaint">
                ⚠️ Concern / complaint (anonymous OK)
              </option>
              <option value="contact">
                📧 General inquiry (needs contact)
              </option>
              <option value="testimonial">⭐ Testimonial</option>
            </select>
          </div>

          <div className="fbm__field">
            <label htmlFor="fbm-subj">Subject</label>
            <input
              id="fbm-subj"
              type="text"
              value={form.subject}
              onChange={(e) => setForm({ ...form, subject: e.target.value })}
              placeholder="Optional — short summary"
            />
          </div>

          <div className="fbm__field">
            <label htmlFor="fbm-body">Message *</label>
            <textarea
              id="fbm-body"
              rows={5}
              value={form.body}
              onChange={(e) => setForm({ ...form, body: e.target.value })}
              required
              placeholder="Tell us what's on your mind…"
            />
          </div>

          <p className="fbm__privacy">
            Name and email are optional — leave blank to stay anonymous. Useful
            if your message concerns someone else. We only use your email to
            reply.
          </p>

          {status === "ok" && (
            <div className="fbm__msg fbm__msg--ok">{msg}</div>
          )}
          {status === "err" && (
            <div className="fbm__msg fbm__msg--err">{msg}</div>
          )}

          <div className="fbm__actions">
            <Button variant="ghost" type="button" onClick={onClose}>
              {t("common.cancel")}
            </Button>
            <Button
              variant="primary"
              type="submit"
              disabled={busy}
              iconRight={<Icon name="send" size={16} />}
            >
              {busy ? "Sending…" : t("common.submit")}
            </Button>
          </div>
        </form>
      </div>
    </>
  );
}
