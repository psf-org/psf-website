"use client";

import { useState, useEffect } from "react";
import { api } from "@/lib/api";
import Icon from "./Icon";
import "./AskAiModal.css";

export default function AskAiModal({ open, onClose }) {
  const [question, setQuestion] = useState("");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState(null); // null | "ok" | "err"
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
    if (question.trim().length < 3) {
      setStatus("err");
      setMsg("Please type your question first.");
      return;
    }
    setBusy(true);
    setStatus(null);
    setMsg("");
    try {
      const res = await api.submitAiInquiry({
        question: question.trim(),
        email: email.trim() || null,
        context_url:
          typeof window !== "undefined" ? window.location.href : null,
        language:
          (typeof document !== "undefined" && document.documentElement.lang) ||
          "en",
      });
      setStatus("ok");
      setMsg(
        res?.message || "Thanks — your question is saved. We'll follow up.",
      );
      setQuestion("");
      setEmail("");
    } catch (err) {
      setStatus("err");
      setMsg(
        err?.body?.detail ||
          err?.message ||
          "Something went wrong. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="askai-scrim" onClick={onClose} />
      <div
        className="askai"
        role="dialog"
        aria-modal="true"
        aria-labelledby="askai-title"
      >
        <button
          type="button"
          className="askai__close"
          onClick={onClose}
          aria-label="Close"
        >
          <Icon name="close" size={22} />
        </button>

        <div className="askai__badge">
          <Icon name="ai" size={16} color="#fff" /> PSF Assistant
        </div>
        <h2 id="askai-title" className="askai__title">
          Ask us anything
        </h2>
        <p className="askai__lead">
          Type your question about PSF — membership, events, services, clusters.
          Our AI assistant is being trained; for now your question reaches our
          team directly and we'll get back to you.
        </p>

        <form onSubmit={handleSubmit} className="askai__form">
          <textarea
            className="askai__input"
            rows={4}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="e.g. How do I become a Golden Circle member?"
            autoFocus
          />
          <input
            className="askai__email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Your email (optional — so we can reply)"
          />

          {status === "ok" && (
            <div className="askai__msg askai__msg--ok">{msg}</div>
          )}
          {status === "err" && (
            <div className="askai__msg askai__msg--err">{msg}</div>
          )}

          <button type="submit" className="askai__submit" disabled={busy}>
            {busy ? "Sending…" : "Ask"}
            <Icon name="arrowRight" size={16} color="#fff" />
          </button>

          <p className="askai__hint">
            We store your question to improve our answers and train the upcoming
            PSF assistant.
          </p>
        </form>
      </div>
    </>
  );
}
