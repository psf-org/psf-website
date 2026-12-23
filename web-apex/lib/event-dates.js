// Event dates as people read them, always in Kigali time.
//   date_tbc            → "July 2027 · dates to be confirmed" (or "June – July 2026")
//   one day, no time    → "Friday 4 December 2026"          (00:00 start = no time was given)
//   one day with time   → "Friday 4 December 2026 · 09:00"
//   several days        → "29 July – 17 August 2025"
const TZ = "Africa/Kigali";
const fmt = (opts) => new Intl.DateTimeFormat("en-GB", { timeZone: TZ, ...opts });
const parts = (d) => Object.fromEntries(fmt({ year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false })
  .formatToParts(d).map((p) => [p.type, p.value]));

export const startOf = (ev) => ev?.starts_at || ev?.start_at || null;
export const endOf = (ev) => ev?.ends_at || ev?.end_at || null;

function sameDay(a, b) {
  const x = parts(a), y = parts(b);
  return x.year === y.year && x.month === y.month && x.day === y.day;
}
const hasTime = (d) => { const p = parts(d); return !(p.hour === "00" && p.minute === "00") && !(p.hour === "24"); };

export function eventWhen(ev) {
  const s = startOf(ev) ? new Date(startOf(ev)) : null;
  const e = endOf(ev) ? new Date(endOf(ev)) : null;
  if (!s) return "Date to be announced";
  if (ev.date_tbc) {
    const m1 = fmt({ month: "long", year: "numeric" }).format(s);
    if (e && fmt({ month: "long" }).format(e) !== fmt({ month: "long" }).format(s)) {
      return `${fmt({ month: "long" }).format(s)} – ${fmt({ month: "long", year: "numeric" }).format(e)} · dates to be confirmed`;
    }
    return `${m1} · dates to be confirmed`;
  }
  if (!e || sameDay(s, e)) {
    const day = fmt({ weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(s);
    return hasTime(s) ? `${day} · ${fmt({ hour: "2-digit", minute: "2-digit", hour12: false }).format(s)}` : day;
  }
  const sameYear = parts(s).year === parts(e).year;
  const a = fmt(sameYear ? { day: "numeric", month: "long" } : { day: "numeric", month: "long", year: "numeric" }).format(s);
  return `${a} – ${fmt({ day: "numeric", month: "long", year: "numeric" }).format(e)}`;
}

/** Badge on the card: { top: "04", bottom: "DEC" } or { top: "JUL", bottom: "2027" } when dates are not fixed. */
export function eventBadge(ev) {
  const s = startOf(ev) ? new Date(startOf(ev)) : null;
  if (!s) return { top: "--", bottom: "TBA" };
  if (ev.date_tbc) return { top: fmt({ month: "short" }).format(s).toUpperCase(), bottom: String(parts(s).year) };
  return { top: parts(s).day, bottom: fmt({ month: "short" }).format(s).toUpperCase() };
}

/** GUIDE-031-Fix2: when an event is over. The API sends `effective_end` (end of its last day in Kigali, or of its
 *  last programme day); older data falls back to the same rule computed here. */
export function effectiveEnd(ev) {
  if (ev?.effective_end) return new Date(ev.effective_end);
  const s = startOf(ev) ? new Date(startOf(ev)) : null;
  if (!s) return null;
  const e = endOf(ev) ? new Date(endOf(ev)) : s;
  let last = new Date(Math.max(e.getTime(), s.getTime()));
  for (const it of ev?.programme || []) {
    const d = Date.parse(`${it.date}T00:00:00+02:00`);
    if (!Number.isNaN(d) && d > last.getTime()) last = new Date(d);
  }
  const p = parts(last);   // end of that Kigali day
  return new Date(Date.parse(`${p.year}-${p.month}-${p.day}T23:59:59+02:00`));
}

/** "ongoing" | "upcoming" | "past" (an event runs until the end of its last day). */
export function eventPhase(ev, now = new Date()) {
  const s = startOf(ev) ? new Date(startOf(ev)) : null;
  if (!s) return "upcoming";
  const e = effectiveEnd(ev);
  if (now < s) return "upcoming";
  if (now > e) return "past";
  return "ongoing";
}

/** GUIDE-026U: exhibitions take visitor feedback from 60 days before the start until 30 days after the end. */
export const EXPO_TYPES = ["exhibition", "ritf_expo"];
export function feedbackOpen(ev, now = new Date()) {
  if (!ev) return false;            // GUIDE-030: every event (expos, NBF, GBF, forums…)
  const s = startOf(ev) ? new Date(startOf(ev)) : null;
  if (!s) return true;
  const e = effectiveEnd(ev);
  return now >= new Date(s.getTime() - 60 * 864e5) && now <= new Date(e.getTime() + 30 * 864e5);
}

export function monthKey(ev) {
  const s = startOf(ev) ? new Date(startOf(ev)) : null;
  if (!s) return null;
  const p = parts(s);
  return { key: `${p.year}-${p.month}`, label: fmt({ month: "long", year: "numeric" }).format(s) };
}

/** GUIDE-031-Fix2: "day 5 of 16" counted in Kigali calendar days (not 24-hour blocks). */
export function dayOfEvent(ev, now = new Date()) {
  const s = startOf(ev) ? new Date(startOf(ev)) : null;
  const e = effectiveEnd(ev);
  if (!s || !e) return null;
  const day = (d) => { const p = parts(d); return Date.UTC(+p.year, +p.month - 1, +p.day) / 864e5; };
  const total = Math.max(1, day(e) - day(s) + 1);
  const n = Math.min(total, Math.max(1, day(now) - day(s) + 1));
  return { n, total, pct: Math.round((n / total) * 100) };
}
