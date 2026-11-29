"use client";

import { useState } from "react";
import Link from "next/link";
import { useI18n } from "@/lib/i18n-context";
import { api } from "@/lib/api";
import Icon from "@/components/common/Icon";
import "./FeedbackFlow.css";

const TYPES = [
  { key: "suggestion", icon: "sparkle", en: ["Suggestion", "An idea to make PSF better"], fr: ["Suggestion", "Une idée pour améliorer la PSF"] },
  { key: "testimonial", icon: "star", en: ["Compliment or testimonial", "Something PSF did well for you"], fr: ["Compliment ou témoignage", "Ce que la PSF a bien fait pour vous"] },
  { key: "issue", icon: "alert", en: ["A problem blocking my business", "Tax, permits, regulation, market access"], fr: ["Un obstacle pour mon entreprise", "Fiscalité, permis, réglementation"] },
  { key: "complaint", icon: "feedback", en: ["Complaint about a PSF service", "Can be sent anonymously"], fr: ["Plainte sur un service PSF", "Peut être envoyée anonymement"] },
];
const EMPTY = { name: "", email: "", phone: "", organization: "", subject: "", body: "", rating: 0 };

export default function FeedbackFlow() {
  const { t, lang } = useI18n();
  const [type, setType] = useState(null);
  const [f, setF] = useState(EMPTY);
  const [anon, setAnon] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [err, setErr] = useState("");
  const L = (x) => x[lang] || x.en;
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const send = async (e) => {
    e.preventDefault();
    setErr("");
    if (f.body.trim().length < 5) return setErr(lang === "fr" ? "Écrivez au moins quelques mots." : "Please write at least a few words.");
    setBusy(true);
    const who = anon ? {} : { name: f.name.trim() || null, email: f.email.trim() || null, phone: f.phone.trim() || null, organization: f.organization.trim() || null };
    const typeLabel = L(TYPES.find((x) => x.key === type))[0];
    const base = { ...who, subject: f.subject.trim() || typeLabel, body: f.body.trim(), source_url: "/feedback" };
    try {
      if (type === "testimonial") await api.submitTestimonial({ ...base, rating: f.rating || null });
      else await api.submitSuggestion({ ...base, is_complaint: type === "complaint", service_category: type === "issue" ? "advocacy" : null });
      setDone(true);
    } catch (x) {
      const d = x?.body?.detail;
      setErr(typeof d === "string" ? d : Array.isArray(d) ? d.map((i) => i.msg).join("; ") : "Sending failed. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    return (
      <div className="fb-done" role="status">
        <span className="fb-done__icon"><Icon name="check" size={30} color="#fff" /></span>
        <h2>{t("feedbackPage.sent")}</h2>
        <p>{type === "testimonial" ? (lang === "fr" ? "Après validation, votre témoignage pourra apparaître sur la page des témoignages." : "Once approved, your words may appear on the Success stories page.") : (lang === "fr" ? "L'équipe concernée lira votre message." : "The right team will read your message.")}</p>
        <div className="fb-done__actions">
          <button type="button" className="btn btn--secondary" onClick={() => { setDone(false); setType(null); setF(EMPTY); }}>{lang === "fr" ? "Envoyer un autre message" : "Send another message"}</button>
          <Link href="/" className="btn btn--primary">{t("common.backToHome")}</Link>
        </div>
      </div>
    );
  }

  return (
    <form className="fb" onSubmit={send}>
      <section className="fb-step">
        <h2><span>1</span>{t("feedbackPage.step1")}</h2>
        <div className="fb-types" role="radiogroup">
          {TYPES.map((x) => (
            <button type="button" role="radio" aria-checked={type === x.key} key={x.key} className="fb-type" onClick={() => setType(x.key)}>
              <Icon name={x.icon} size={22} />
              <b>{L(x)[0]}</b>
              <small>{L(x)[1]}</small>
            </button>
          ))}
        </div>
      </section>

      {type && (
        <section className="fb-step">
          <h2><span>2</span>{t("feedbackPage.step2")}</h2>
          {type === "testimonial" && (
            <div className="fb-rating" role="radiogroup" aria-label={t("feedbackPage.rating")}>
              <span>{t("feedbackPage.rating")}</span>
              {[1, 2, 3, 4, 5].map((n) => (
                <button type="button" key={n} role="radio" aria-checked={f.rating === n} aria-label={`${n}/5`} className={n <= f.rating ? "on" : ""} onClick={() => setF({ ...f, rating: n })}>★</button>
              ))}
            </div>
          )}
          <label className="fb-field">{lang === "fr" ? "Sujet" : "Subject"} <em>({t("feedbackPage.optional")})</em><input value={f.subject} onChange={set("subject")} maxLength={300} /></label>
          <label className="fb-field">{lang === "fr" ? "Message" : "Message"}
            <textarea required minLength={5} maxLength={5000} rows={6} value={f.body} onChange={set("body")} placeholder={type === "issue" ? (lang === "fr" ? "Décrivez l'obstacle, où et depuis quand…" : "Describe the problem, where it happens and since when…") : ""} />
            <span className="fb-count">{f.body.length}/5000</span>
          </label>
        </section>
      )}

      {type && (
        <section className="fb-step">
          <h2><span>3</span>{t("feedbackPage.step3")}</h2>
          {type !== "testimonial" && <label className="fb-check"><input type="checkbox" checked={anon} onChange={(e) => setAnon(e.target.checked)} />{t("feedbackPage.anonymous")}</label>}
          {!anon && (
            <div className="fb-fields">
              <label className="fb-field">{lang === "fr" ? "Nom" : "Name"} <em>({t("feedbackPage.optional")})</em><input value={f.name} onChange={set("name")} maxLength={300} autoComplete="name" /></label>
              <label className="fb-field">{lang === "fr" ? "Entreprise" : "Business"} <em>({t("feedbackPage.optional")})</em><input value={f.organization} onChange={set("organization")} maxLength={300} autoComplete="organization" /></label>
              <label className="fb-field">Email <em>({t("feedbackPage.optional")})</em><input type="email" value={f.email} onChange={set("email")} autoComplete="email" /></label>
              <label className="fb-field">{lang === "fr" ? "Téléphone" : "Phone"} <em>({t("feedbackPage.optional")})</em><input type="tel" value={f.phone} onChange={set("phone")} maxLength={50} autoComplete="tel" /></label>
            </div>
          )}
          {type === "testimonial" && <p className="fb-hint">{t("feedbackPage.testimonial")}.</p>}
          {err && <p className="fb-err" role="alert">{err}</p>}
          <button type="submit" className="btn btn--primary fb-send" disabled={busy}>{busy ? "…" : t("feedbackPage.send")} <Icon name="send" size={16} color="#fff" /></button>
        </section>
      )}
    </form>
  );
}
