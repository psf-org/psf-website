"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useI18n } from "@/lib/i18n-context";
import { api } from "@/lib/api";
import Icon from "./Icon";
import "./AskAiModal.css";

const SUGGEST = {
  en: ["How do I become a member?", "When is the next trade fair?", "How do I book an expo stand?", "Where is the PSF office?"],
  fr: ["Comment devenir membre ?", "Quand a lieu la prochaine foire ?", "Comment réserver un stand ?", "Où se trouve la PSF ?"],
  rw: ["Nigute naba umunyamuryango?", "Imurikagurisha rizaba ryari?", "Nakodesha nte ikibanza?", "PSF ikorera he?"],
};

// **bold** in answers (titles of PSF articles/events the assistant points to); everything else stays plain text
function Rich({ text }) {
  return String(text || "").split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    part.startsWith("**") && part.endsWith("**") ? <b key={i}>{part.slice(2, -2)}</b> : <span key={i}>{part}</span>);
}

export default function AskAiModal({ open, onClose }) {
  const { t, lang } = useI18n();
  const path = usePathname();
  const [q, setQ] = useState("");
  const [email, setEmail] = useState("");
  const [trap, setTrap] = useState("");
  const [chat, setChat] = useState([]);
  const [busy, setBusy] = useState(false);
  const [hints, setHints] = useState([]);
  const box = useRef(null);
  const end = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    document.body.style.overflow = "hidden";
    const k = (e) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", k);
    setTimeout(() => box.current?.focus(), 50);
    return () => {
      document.body.style.overflow = "";
      document.removeEventListener("keydown", k);
    };
  }, [open, onClose]);
  useEffect(() => {
    end.current?.scrollIntoView({ block: "end", behavior: "smooth" });
  }, [chat, busy]);
  // questions PSF already answers, offered while typing (after 3 letters, 250 ms after the last key)
  useEffect(() => {
    const text = q.trim();
    if (!open || text.length < 3) { setHints([]); return undefined; }
    let alive = true;
    const timer = setTimeout(() => {
      api.aiSuggest(text).then((r) => alive && setHints((r.items || []).filter((x) => x.toLowerCase() !== text.toLowerCase()).slice(0, 5)))
        .catch(() => alive && setHints([]));
    }, 250);
    return () => { alive = false; clearTimeout(timer); };
  }, [q, open]);

  if (!open) return null;

  const ask = async (text) => {
    const question = (text ?? q).trim();
    if (question.length < 3 || busy) return;
    setQ("");
    setHints([]);
    setChat((c) => [...c, { who: "me", text: question }]);
    setBusy(true);
    try {
      const r = await api.submitAiInquiry({ question, language: lang, context_url: path, email: email || null, website: trap || null });
      setChat((c) => [...c, { who: "psf", text: r.answer || r.message, links: r.links || [], source: r.source }]);
    } catch {
      setChat((c) => [...c, { who: "psf", text: "Sorry, the assistant is not reachable right now. Call +250 788 123 300 or write to secretariat@psf.org.rw.", links: [{ label: "Contact PSF", href: "/contact" }] }]);
    } finally {
      setBusy(false);
      box.current?.focus();
    }
  };

  return (
    <>
      <div className="askai-scrim" onClick={onClose} aria-hidden="true" />
      <section className="askai askai--chat" role="dialog" aria-modal="true" aria-labelledby="askai-title">
        <header className="askai__head">
          <span className="askai__badge"><Icon name="ai" size={18} color="#fff" /></span>
          <div>
            <h2 id="askai-title">{t("assistant.title")}</h2>
            <p>{t("assistant.lead")}</p>
          </div>
          <button type="button" className="askai__x" onClick={onClose} aria-label={t("common.close")}><Icon name="close" size={18} /></button>
        </header>

        <div className="askai__log" aria-live="polite">
          {chat.length === 0 && (
            <div className="askai__suggest">
              <p>{t("assistant.suggestions")}</p>
              {(SUGGEST[lang] || SUGGEST.en).map((s) => <button key={s} type="button" onClick={() => ask(s)}>{s}</button>)}
            </div>
          )}
          {chat.map((m, i) => (
            <div key={i} className={`askai__msg askai__msg--${m.who}`}>
              <p><Rich text={m.text} /></p>
              {m.links?.length > 0 && (
                <div className="askai__links">
                  {m.links.map((l) => (l.href.startsWith("http")
                    ? <a key={l.href} href={l.href} target="_blank" rel="noopener noreferrer">{l.label} ↗</a>
                    : <Link key={l.href} href={l.href} onClick={onClose}>{l.label} →</Link>))}
                </div>
              )}
              {m.source === "fallback" && <small>{t("assistant.saved")}</small>}
            </div>
          ))}
          {busy && <div className="askai__msg askai__msg--psf askai__typing"><span /><span /><span /></div>}
          <div ref={end} />
        </div>

        <form className="askai__form" onSubmit={(e) => { e.preventDefault(); ask(); }}>
          <input type="text" name="website" value={trap} onChange={(e) => setTrap(e.target.value)} tabIndex={-1} autoComplete="off" className="askai__trap" aria-hidden="true" />
          {hints.length > 0 && (
            <div className="askai__hints" role="listbox" aria-label={t("assistant.suggestions")}>
              {hints.map((h) => <button key={h} type="button" role="option" aria-selected="false" onClick={() => ask(h)}>{h}</button>)}
            </div>
          )}
          <div className="askai__row">
            <input ref={box} value={q} onChange={(e) => setQ(e.target.value)} maxLength={2000} placeholder={t("assistant.placeholder")} aria-label={t("assistant.placeholder")} />
            <button type="submit" disabled={busy || q.trim().length < 3} aria-label={t("assistant.send")}><Icon name="send" size={18} color="#fff" /></button>
          </div>
          {chat.some((m) => m.source === "fallback") && (
            <input type="email" className="askai__email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder={t("assistant.email")} />
          )}
          <p className="askai__note">{t("assistant.disclaimer")}</p>
        </form>
      </section>
    </>
  );
}
