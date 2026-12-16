import "./Programme.css";

// GUIDE-031: the day-by-day programme / line-up of an event (official opening, artists, activities).
// The organisers keep adding to it while the event runs; today's day is highlighted, past days are dimmed.
const KIND = {
  opening: ["Official opening", "prog__kind--opening"],
  artist: ["Live performance", "prog__kind--artist"],
  activity: ["Activity", "prog__kind--activity"],
  closing: ["Closing", "prog__kind--closing"],
  other: ["Highlight", "prog__kind--other"],
};
const TZ = "Africa/Kigali";
const todayKigali = () => new Date().toLocaleDateString("en-CA", { timeZone: TZ });   // YYYY-MM-DD
const dayLabel = (d) =>
  new Date(`${d}T12:00:00+02:00`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: TZ });

export default function Programme({ items = [], updatedAt, title = "Programme & line-up", compact = false, limit }) {
  if (!items.length) return null;
  const today = todayKigali();
  let list = items;
  if (compact) list = items.filter((i) => i.date >= today).slice(0, limit || 4);
  if (!list.length) return null;
  const days = [];
  for (const i of list) {
    const last = days[days.length - 1];
    if (last && last.date === i.date) last.items.push(i);
    else days.push({ date: i.date, items: [i] });
  }
  const updated = updatedAt ? new Date(updatedAt).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: TZ }) : null;
  return (
    <div className={`prog${compact ? " prog--compact" : ""}`}>
      {!compact && (
        <div className="prog__head">
          <h2>{title}</h2>
          <p>The line-up grows as the event goes on: new artists and surprises are added here.{updated && <span> Last update {updated}.</span>}</p>
        </div>
      )}
      <ol className="prog__days">
        {days.map((d) => {
          const state = d.date === today ? "today" : d.date < today ? "past" : "next";
          return (
            <li key={d.date} className={`prog__day prog__day--${state}`}>
              <div className="prog__date">
                <span>{dayLabel(d.date)}</span>
                {state === "today" && <em>Today</em>}
              </div>
              <ul className="prog__items">
                {d.items.map((i, n) => {
                  const [label, cls] = KIND[i.kind] || KIND.other;
                  return (
                    <li key={n} className="prog__item">
                      <span className="prog__time">{i.time || "All day"}</span>
                      <div>
                        <span className={`prog__kind ${cls}`}>{label}</span>
                        <b className="prog__title">{i.title}</b>
                        {i.description && !compact && <p className="prog__desc">{i.description}</p>}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
