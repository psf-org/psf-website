"use client";

import { useState } from "react";
import { useI18n } from "@/lib/i18n-context";
import { api } from "@/lib/api";
import Icon from "./Icon";
import "./NewsletterSubscribe.css";

/**
 * Variants:
 *   footer  — inline horizontal form, used in Footer band
 *   inline  — standalone block, used on /about, /publications
 *   compact — just email + arrow, used in sidebar slots
 */
export default function NewsletterSubscribe({ variant = "footer" }) {
  const { t, lang } = useI18n();
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState(null); // null | "ok" | "err"
  const [msg, setMsg] = useState("");

  async function handleSubmit(e) {
    e.preventDefault();
    if (!email) return;
    setBusy(true);
    setStatus(null);
    setMsg("");
    try {
      const result = await api.subscribeNewsletter({
        email,
        language: lang,
        categories: ["general"],
        source_url: typeof window !== "undefined" ? window.location.href : null,
      });
      if (result.ok) {
        setStatus("ok");
        setMsg(result.message || t("newsletter.ok"));
        setEmail("");
      } else {
        setStatus("err");
        setMsg(result.message || "Subscription failed.");
      }
    } catch (e) {
      setStatus("err");
      setMsg(e.body?.detail || e.message || "Subscription failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className={`nl nl--${variant}`}>
      <div className="nl__field">
        <input
          type="email"
          className="nl__input"
          placeholder={t("newsletter.placeholder")}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          aria-label="Email address"
        />
        <button type="submit" className="nl__submit" disabled={busy}>
          {busy ? (
            <Icon name="clock" size={16} />
          ) : (
            <>
              <span>{t("newsletter.cta")}</span>
              <Icon name="arrowRight" size={16} />
            </>
          )}
        </button>
      </div>

      {status === "ok" && <div className="nl__msg nl__msg--ok">{msg}</div>}
      {status === "err" && <div className="nl__msg nl__msg--err">{msg}</div>}
    </form>
  );
}
