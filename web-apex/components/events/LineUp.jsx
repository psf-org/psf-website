"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { resolveMediaUrl } from "@/lib/media";
import { useI18n } from "@/lib/i18n-context";
import "./LineUp.css";

// GUIDE-031-Fix2: the line-up as day tabs + act cards (chosen layout "Day tabs + artist cards").
//   · chips for every programme day: past days ticked, Today highlighted, the next days after it
//   · cards with the act's photo (or a coloured initial), time, type, short text and link
//   · "Who performed so far": every past act, day by day, so visitors see who already came
const TZ = "Africa/Kigali";
const T = {
  en: { title: "Programme & line-up", today: "Today", tomorrow: "Tomorrow", allDay: "All day", performed: "Performed",
    now: "On now", next: "Up next", follow: "Follow", past: "Who performed so far", update: "Last update",
    lead: "New acts and surprises are added as the event goes on.", none: "Nothing planned this day yet.",
    kinds: { opening: "Official opening", artist: "Live performance", activity: "Activity", closing: "Closing", other: "Highlight" } },
  fr: { title: "Programme & affiche", today: "Aujourd'hui", tomorrow: "Demain", allDay: "Toute la journée", performed: "Déjà passé",
    now: "En ce moment", next: "Ensuite", follow: "Suivre", past: "Qui est déjà passé", update: "Mis à jour",
    lead: "De nouveaux artistes et surprises sont ajoutés au fil de l'événement.", none: "Rien de prévu ce jour pour l'instant.",
    kinds: { opening: "Ouverture officielle", artist: "Concert", activity: "Activité", closing: "Clôture", other: "Temps fort" } },
};
const kigaliDay = (d = new Date()) => d.toLocaleDateString("en-CA", { timeZone: TZ });
const kigaliTime = (d = new Date()) => d.toLocaleTimeString("en-GB", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hour12: false });
const fmtDay = (d, lang, o) => new Date(`${d}T12:00:00+02:00`).toLocaleDateString(lang === "fr" ? "fr-FR" : "en-GB", { timeZone: TZ, ...o });
const addDays = (d, n) => kigaliDay(new Date(Date.parse(`${d}T12:00:00+02:00`) + n * 864e5));
const HUES = ["#059669", "#f97316", "#2563eb", "#9333ea", "#db2777", "#0891b2"];
const hue = (s) => HUES[[...s].reduce((a, c) => a + c.charCodeAt(0), 0) % HUES.length];
const initials = (s) => s.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();

function Card({ it, state, t }) {
  const img = resolveMediaUrl(it.image);
  return (
    <article className={`lu-card lu-card--${state}`}>
      <div className="lu-card__media" style={img ? undefined : { background: `linear-gradient(135deg, ${hue(it.title)}, #0f172a)` }}>
        {img ? <img src={img} alt={it.title} loading="lazy" decoding="async" /> : <span className="lu-card__ini">{initials(it.title)}</span>}
        <span className="lu-card__time">{it.time || t.allDay}</span>
        {state === "past" && <span className="lu-card__stamp">✓ {t.performed}</span>}
        {state === "now" && <span className="lu-card__live"><i /> {t.now}</span>}
        {state === "next" && <span className="lu-card__nextb">{t.next}</span>}
      </div>
      <div className="lu-card__body">
        <span className={`lu-kind lu-kind--${it.kind || "other"}`}>{t.kinds[it.kind] || t.kinds.other}</span>
        <h3 className="lu-card__title">{it.title}</h3>
        {it.description && <p className="lu-card__desc">{it.description}</p>}
        {it.link && <a className="lu-card__link" href={it.link} target="_blank" rel="noopener noreferrer">{t.follow} →</a>}
      </div>
    </article>
  );
}

export default function LineUp({ items = [], updatedAt, title }) {
  const lang = useI18n().lang === "fr" ? "fr" : "en";
  const t = T[lang];
  const [today, setToday] = useState(() => kigaliDay());
  const [clock, setClock] = useState(() => kigaliTime());
  useEffect(() => {            // keeps "On now" right while the page stays open
    const id = setInterval(() => { setToday(kigaliDay()); setClock(kigaliTime()); }, 60000);
    return () => clearInterval(id);
  }, []);
  const days = useMemo(() => {
    const m = new Map();
    for (const i of items) { if (!m.has(i.date)) m.set(i.date, []); m.get(i.date).push(i); }
    return [...m.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([date, list]) => ({ date, list }));
  }, [items]);
  const initial = useMemo(() => {
    const d = days.find((x) => x.date >= today);
    return (d || days[days.length - 1])?.date;
  }, [days, today]);
  const [sel, setSel] = useState(initial);
  useEffect(() => { setSel((s) => (days.some((d) => d.date === s) ? s : initial)); }, [days, initial]);
  const rail = useRef(null);
  useEffect(() => {
    const el = rail.current?.querySelector(".lu-chip.is-sel");
    if (el && rail.current) rail.current.scrollTo({ left: el.offsetLeft - rail.current.clientWidth / 2 + el.clientWidth / 2, behavior: "smooth" });
  }, [sel]);
  if (!days.length) return null;
  const day = days.find((d) => d.date === sel) || days[0];
  // state of each act on the selected day: past / now / next / later
  const stateOf = (d, it, list) => {
    if (d < today) return "past";
    if (d > today) return "later";
    const started = list.filter((x) => x.time && x.time <= clock);
    const cur = started[started.length - 1];
    if (cur === it) return "now";
    if (it.time && it.time <= clock) return "past";
    const upcoming = list.find((x) => !x.time || x.time > clock);
    return upcoming === it ? "next" : "later";
  };
  const pastDays = days.filter((d) => d.date < today);
  const updated = updatedAt ? new Date(updatedAt).toLocaleString(lang === "fr" ? "fr-FR" : "en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: TZ }) : null;
  const chipSub = (d) => (d === today ? t.today : d === addDays(today, 1) ? t.tomorrow : fmtDay(d, lang, { weekday: "short" }));
  return (
    <section className="lu" aria-label={title || t.title}>
      <header className="lu__head">
        <div>
          <h2 className="lu__title">{title || t.title}</h2>
          <p className="lu__lead">{t.lead}{updated && <span> · {t.update} {updated}</span>}</p>
        </div>
      </header>
      <div className="lu__rail" ref={rail} role="tablist">
        {days.map((d) => {
          const st = d.date < today ? "past" : d.date === today ? "today" : "next";
          return (
            <button key={d.date} type="button" role="tab" aria-selected={d.date === day.date}
              className={`lu-chip lu-chip--${st}${d.date === day.date ? " is-sel" : ""}`} onClick={() => setSel(d.date)}>
              <span className="lu-chip__sub">{st === "past" ? "✓ " : ""}{chipSub(d.date)}</span>
              <span className="lu-chip__day">{fmtDay(d.date, lang, { day: "numeric", month: "short" })}</span>
              <span className="lu-chip__n">{d.list.length}</span>
            </button>
          );
        })}
      </div>
      <div className="lu__dayhead">{fmtDay(day.date, lang, { weekday: "long", day: "numeric", month: "long" })}</div>
      <div className="lu__grid" role="tabpanel">
        {day.list.map((it, n) => <Card key={`${it.date}-${n}`} it={it} t={t} state={stateOf(day.date, it, day.list)} />)}
      </div>
      {pastDays.length > 0 && (
        <details className="lu__past">
          <summary>{t.past} <b>{pastDays.reduce((a, d) => a + d.list.length, 0)}</b></summary>
          <ol>
            {pastDays.slice().reverse().map((d) => (
              <li key={d.date}>
                <button type="button" className="lu__pastday" onClick={() => { setSel(d.date); rail.current?.scrollIntoView({ behavior: "smooth", block: "center" }); }}>
                  {fmtDay(d.date, lang, { weekday: "short", day: "numeric", month: "short" })}
                </button>
                <span className="lu__pastacts">
                  {d.list.map((it, n) => (
                    <span key={n} className="lu__pastact">
                      {it.image ? <img src={resolveMediaUrl(it.image)} alt="" loading="lazy" /> : <i style={{ background: hue(it.title) }}>{initials(it.title)}</i>}
                      {it.title}
                    </span>
                  ))}
                </span>
              </li>
            ))}
          </ol>
        </details>
      )}
    </section>
  );
}
