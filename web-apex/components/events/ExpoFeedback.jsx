"use client";
// Step 16 (GUIDE-026) → GUIDE-031-Fix2: feedback on every event. Exhibitions get a short, friendly survey (EN/FR):
// role, rating, what went well, what to improve, then (exhibitors) "was it worth it?" without any amounts, what was
// missing and what they gained, then PSF membership, then up to 3 questions of the organisers. NBF, GBF, forums keep
// the short form. Goes to Dashboard → Event feedback (one tab per event).
import { useState } from "react";
import { api } from "@/lib/api";
import { useI18n } from "@/lib/i18n-context";
import RegisterQR from "./RegisterQR";
import "./ExpoFeedback.css";

const EXPO = ["exhibition", "ritf_expo"];
const T = {
  en: {
    hNow: "You are at the expo? Tell us how it is going", hPast: "Were you there? Tell us how it went", hNext: "Help us shape this expo",
    hNowE: "You are at the event? Tell us how it is going", hNextE: "Help us shape this event",
    lead: "Two minutes, all optional except your message. The organising team reads every answer.",
    as: "I'm here as", roles: { visitor: "Visitor", exhibitor: "Exhibitor", other: "Other" },
    rateNow: "How is it going so far?", ratePast: "How was it overall?",
    msg: "What did you enjoy, or what should the team know?", improve: "One thing we could do better next time (optional)",
    bizQ: "Has the expo been worth it for your business so far?",
    biz: { yes: "Yes, it paid off", partly: "Partly", not_yet: "Not yet" },
    gapsQ: "What would have helped most?",
    gaps: { more_visitors: "More visitors", stand_location: "A better stand spot", promotion: "More promotion", buyer_meetings: "Meetings with buyers", logistics: "Logistics (power, transport…)", other: "Something else" },
    gainsQ: "Whatever the sales, did you gain…",
    gains: { customers: "New customers", contacts: "Useful contacts", partners: "Partners", visibility: "Visibility for my brand", learning: "New ideas & learning" },
    memQ: "Are you a PSF member?", mem: { yes: "Yes", no: "No", unsure: "Not sure" },
    catQ: "Which membership?", cats: { ordinary: "Ordinary (through an association or chamber)", indashyikirwa: "Indashyikirwa", golden_circle: "Golden Circle", association: "My association / chamber is a member", not_sure: "I don't know" },
    joinQ: "Would you like PSF to tell you how to join?", yes: "Yes", no: "No",
    knowQ: "What do you know about PSF? (optional)",
    contact: "Leave a contact if you would like an answer", name: "Name", phone: "Phone", email: "E-mail", org: "Company / organisation",
    send: "Send feedback", sending: "Sending…", err: "Please check the form (a message of at least 5 characters, a valid e-mail) and try again.",
    kinds: [["idea", "Idea"], ["praise", "Praise"], ["problem", "Problem"], ["question", "Question"]],
    attended: "I attended / took part", partner: "Partner / sponsor", qr: "QR code", hideQr: "Hide QR", poster: "Poster", scan: "Scan to give feedback",
  },
  fr: {
    hNow: "Vous êtes à l'expo ? Dites-nous comment ça se passe", hPast: "Vous y étiez ? Dites-nous comment c'était", hNext: "Aidez-nous à préparer cette expo",
    hNowE: "Vous êtes à l'événement ? Dites-nous comment ça se passe", hNextE: "Aidez-nous à préparer cet événement",
    lead: "Deux minutes, tout est facultatif sauf votre message. L'équipe d'organisation lit chaque réponse.",
    as: "Je suis", roles: { visitor: "Visiteur", exhibitor: "Exposant", other: "Autre" },
    rateNow: "Comment ça se passe jusqu'ici ?", ratePast: "Comment était-ce dans l'ensemble ?",
    msg: "Qu'avez-vous apprécié, ou que doit savoir l'équipe ?", improve: "Une chose à améliorer la prochaine fois (facultatif)",
    bizQ: "L'expo en a-t-elle valu la peine pour votre entreprise jusqu'ici ?",
    biz: { yes: "Oui, ça a payé", partly: "En partie", not_yet: "Pas encore" },
    gapsQ: "Qu'est-ce qui aurait le plus aidé ?",
    gaps: { more_visitors: "Plus de visiteurs", stand_location: "Un meilleur emplacement", promotion: "Plus de promotion", buyer_meetings: "Des rencontres avec des acheteurs", logistics: "Logistique (électricité, transport…)", other: "Autre chose" },
    gainsQ: "Quelles que soient les ventes, avez-vous gagné…",
    gains: { customers: "De nouveaux clients", contacts: "Des contacts utiles", partners: "Des partenaires", visibility: "De la visibilité", learning: "Des idées et des apprentissages" },
    memQ: "Êtes-vous membre de la PSF ?", mem: { yes: "Oui", no: "Non", unsure: "Je ne sais pas" },
    catQ: "Quelle adhésion ?", cats: { ordinary: "Ordinaire (via une association ou chambre)", indashyikirwa: "Indashyikirwa", golden_circle: "Golden Circle", association: "Mon association / ma chambre est membre", not_sure: "Je ne sais pas" },
    joinQ: "Souhaitez-vous que la PSF vous explique comment adhérer ?", yes: "Oui", no: "Non",
    knowQ: "Que savez-vous de la PSF ? (facultatif)",
    contact: "Laissez un contact si vous souhaitez une réponse", name: "Nom", phone: "Téléphone", email: "E-mail", org: "Entreprise / organisation",
    send: "Envoyer", sending: "Envoi…", err: "Vérifiez le formulaire (un message d'au moins 5 caractères, un e-mail valide) et réessayez.",
    kinds: [["idea", "Idée"], ["praise", "Félicitations"], ["problem", "Problème"], ["question", "Question"]],
    attended: "J'ai participé", partner: "Partenaire / sponsor", qr: "Code QR", hideQr: "Masquer le QR", poster: "Affiche", scan: "Scannez pour donner votre avis",
  },
};

function Chips({ value, options, onPick, multi = false, label }) {
  const on = (k) => (multi ? (value || []).includes(k) : value === k);
  return (
    <div className="xf__chips" role={multi ? "group" : "radiogroup"} aria-label={label}>
      {options.map(([k, l]) => (
        <button type="button" key={k} role={multi ? "checkbox" : "radio"} aria-checked={on(k)} className={on(k) ? "is-on" : ""}
          onClick={() => onPick(multi ? (on(k) ? value.filter((x) => x !== k) : [...(value || []), k]) : on(k) ? null : k)}>{l}</button>
      ))}
    </div>
  );
}

export default function ExpoFeedback({ slug, title, phase, eventType, qrUrl, form = {} }) {
  const { lang: L } = useI18n();
  const lang = L === "fr" ? "fr" : "en";
  const t = T[lang];
  const expo = !eventType || EXPO.includes(eventType);
  const cfg = { business: form.business !== false, membership: form.membership !== false, extra: form.extra || [] };
  const [f, setF] = useState({ kind: "idea", rating: 0, message: "", improve: "", name: "", email: "", phone: "", organization: "",
    role: "visitor", website: "", biz_return: null, biz_gaps: [], biz_gains: [], psf_member: null, member_category: "",
    join_interest: null, psf_knowledge: "", extra: {} });
  const [state, setState] = useState(null);
  const [showQr, setShowQr] = useState(false);   // GUIDE-031: hidden by default; staff open it when needed
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const put = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const exhibitor = expo && f.role === "exhibitor";

  async function send(e) {
    e.preventDefault();
    setState({ busy: true });
    const kind = expo ? (f.rating >= 5 ? "praise" : f.rating && f.rating <= 2 ? "problem" : "idea") : f.kind;
    const body = { kind, rating: f.rating || null, message: f.message, name: f.name, email: f.email || null, phone: f.phone,
      organization: f.organization, role: f.role, website: f.website, lang };
    if (expo) {
      Object.assign(body, { improve: f.improve || null, extra: Object.fromEntries(Object.entries(f.extra).filter(([, v]) => v)) });
      if (exhibitor && cfg.business) Object.assign(body, { biz_return: f.biz_return, biz_gaps: f.biz_return && f.biz_return !== "yes" ? f.biz_gaps : [], biz_gains: f.biz_gains });
      if (cfg.membership && f.psf_member) Object.assign(body, { psf_member: f.psf_member, member_category: f.psf_member === "yes" ? f.member_category || null : null,
        join_interest: f.psf_member !== "yes" ? f.join_interest : null, psf_knowledge: f.psf_knowledge || null });
    }
    try {
      const d = await api.sendExpoFeedback(slug, body);
      setState({ ok: d.message });
    } catch (x) { setState({ err: typeof x.body?.detail === "string" ? x.body.detail : t.err }); }
  }

  if (state?.ok) return <div className="xf xf--done" id="feedback"><b>✓</b> {state.ok}</div>;
  const heading = phase === "ongoing" ? (expo ? t.hNow : t.hNowE) : phase === "past" ? t.hPast : expo ? t.hNext : t.hNextE;
  return (
    <form className="xf" id="feedback" onSubmit={send}>
      <div className="xf__head">
        <div>
          <h2>{heading}</h2>
          <p className="xf__lead">{t.lead} <span className="xf__ev">{title}</span></p>
        </div>
        {qrUrl && (
          <div className="xf__qr">
            {showQr && <RegisterQR url={qrUrl} size={96} label={t.scan} />}
            <div className="xf__qr-btns">
              <button type="button" onClick={() => setShowQr((v) => !v)}>{showQr ? t.hideQr : t.qr}</button>
              <a href={`/events/${slug}/feedback-poster`} target="_blank" rel="noopener">{t.poster}</a>
            </div>
          </div>
        )}
      </div>

      {expo ? (
        <div className="xf__row"><span className="xf__q">{t.as}</span>
          <Chips value={f.role} label={t.as} options={Object.entries(t.roles)} onPick={(v) => put("role", v || "visitor")} />
        </div>
      ) : (
        <Chips value={f.kind} label="Type" options={t.kinds} onPick={(v) => put("kind", v || "idea")} />
      )}

      {phase !== "upcoming" && (
        <div className="xf__row"><span className="xf__q">{phase === "past" ? t.ratePast : t.rateNow}</span>
          <div className="xf__stars">
            {[1, 2, 3, 4, 5].map((n) => (
              <button type="button" key={n} className={n <= f.rating ? "is-on" : ""} onClick={() => put("rating", n)} aria-label={`${n}/5`}>★</button>
            ))}
          </div>
        </div>
      )}

      <textarea required minLength={5} maxLength={3000} rows={3} placeholder={expo ? t.msg : t.msg} value={f.message} onChange={set("message")} aria-label={t.msg} />
      {expo && <input placeholder={t.improve} value={f.improve} onChange={set("improve")} maxLength={2000} aria-label={t.improve} />}

      {exhibitor && cfg.business && (
        <fieldset className="xf__box">
          <legend>{t.bizQ}</legend>
          <Chips value={f.biz_return} label={t.bizQ} options={Object.entries(t.biz)} onPick={(v) => put("biz_return", v)} />
          {f.biz_return && f.biz_return !== "yes" && (
            <><span className="xf__q">{t.gapsQ}</span>
              <Chips multi value={f.biz_gaps} label={t.gapsQ} options={Object.entries(t.gaps)} onPick={(v) => put("biz_gaps", v)} /></>
          )}
          <span className="xf__q">{t.gainsQ}</span>
          <Chips multi value={f.biz_gains} label={t.gainsQ} options={Object.entries(t.gains)} onPick={(v) => put("biz_gains", v)} />
        </fieldset>
      )}

      {expo && cfg.membership && f.role !== "visitor" && (
        <fieldset className="xf__box">
          <legend>{t.memQ}</legend>
          <Chips value={f.psf_member} label={t.memQ} options={Object.entries(t.mem)} onPick={(v) => put("psf_member", v)} />
          {f.psf_member === "yes" && (
            <select value={f.member_category} onChange={set("member_category")} aria-label={t.catQ}>
              <option value="">{t.catQ}</option>
              {Object.entries(t.cats).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
          )}
          {f.psf_member && f.psf_member !== "yes" && (
            <><span className="xf__q">{t.joinQ}</span>
              <Chips value={f.join_interest === null ? null : f.join_interest ? "y" : "n"} label={t.joinQ}
                options={[["y", t.yes], ["n", t.no]]} onPick={(v) => put("join_interest", v === null ? null : v === "y")} /></>
          )}
          {f.psf_member && <input placeholder={t.knowQ} value={f.psf_knowledge} onChange={set("psf_knowledge")} maxLength={1000} aria-label={t.knowQ} />}
        </fieldset>
      )}

      {expo && cfg.extra.length > 0 && (
        <fieldset className="xf__box">
          {cfg.extra.map((q) => {
            const label = (lang === "fr" && q.q_fr) || q.q;
            return q.type === "yesno" ? (
              <div key={q.id} className="xf__row"><span className="xf__q">{label}</span>
                <Chips value={f.extra[q.id] || null} label={label} options={[["yes", t.yes], ["no", t.no]]}
                  onPick={(v) => put("extra", { ...f.extra, [q.id]: v || "" })} /></div>
            ) : (
              <input key={q.id} placeholder={label} aria-label={label} maxLength={500} value={f.extra[q.id] || ""}
                onChange={(e) => put("extra", { ...f.extra, [q.id]: e.target.value })} />
            );
          })}
        </fieldset>
      )}

      <span className="xf__q">{t.contact}</span>
      <div className="xf__grid">
        <input placeholder={t.name} value={f.name} onChange={set("name")} maxLength={150} aria-label={t.name} />
        <input placeholder={t.phone} value={f.phone} onChange={set("phone")} maxLength={40} inputMode="tel" aria-label={t.phone} />
        <input type="email" placeholder={t.email} value={f.email} onChange={set("email")} maxLength={200} aria-label={t.email} />
        <input placeholder={t.org} value={f.organization} onChange={set("organization")} maxLength={200} aria-label={t.org} />
      </div>
      {!expo && (
        <select value={f.role} onChange={set("role")} aria-label="Role">
          <option value="visitor">{t.attended}</option>
          <option value="partner">{t.partner}</option><option value="other">{t.roles.other}</option>
        </select>
      )}
      <input className="xf__hp" tabIndex={-1} autoComplete="off" value={f.website} onChange={set("website")} aria-hidden="true" />
      {state?.err && <p className="xf__err" role="alert">{state.err}</p>}
      <button className="xf__send" disabled={state?.busy || f.message.trim().length < 5}>{state?.busy ? t.sending : t.send}</button>
    </form>
  );
}
