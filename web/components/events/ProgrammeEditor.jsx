"use client";

// GUIDE-031: day-by-day programme / line-up. Add the official opening, each artist and activity as they are confirmed;
// the public event page and /events/exhibitions show it the moment you save.
const KINDS = [
  ["opening", "Official opening"],
  ["artist", "Artist / live performance"],
  ["activity", "Activity"],
  ["closing", "Closing"],
  ["other", "Other highlight"],
];

export default function ProgrammeEditor({ value = [], onChange, startDate }) {
  const rows = value;
  const set = (i, k, v) => onChange(rows.map((r, j) => (j === i ? { ...r, [k]: v } : r)));
  const add = () => {
    const last = rows[rows.length - 1];
    onChange([...rows, { date: last?.date || (startDate || "").slice(0, 10), time: "", kind: "artist", title: "", description: "" }]);
  };
  const remove = (i) => onChange(rows.filter((_, j) => j !== i));
  const sort = () => onChange([...rows].sort((a, b) => `${a.date} ${a.time || "99:99"}`.localeCompare(`${b.date} ${b.time || "99:99"}`)));
  return (
    <div className="prg-ed">
      {rows.length === 0 && <p className="prg-ed__empty">Nothing yet. Add the official opening, then each artist or activity as soon as it is confirmed.</p>}
      {rows.map((r, i) => (
        <div key={i} className="prg-ed__row">
          <input type="date" className="fabric-input" value={r.date || ""} onChange={(e) => set(i, "date", e.target.value)} aria-label="Day" />
          <input type="time" className="fabric-input" value={r.time || ""} onChange={(e) => set(i, "time", e.target.value)} aria-label="Time (optional)" />
          <select className="fabric-input" value={r.kind || "other"} onChange={(e) => set(i, "kind", e.target.value)} aria-label="Type">
            {KINDS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
          <input className="fabric-input prg-ed__title" value={r.title || ""} maxLength={120} placeholder="e.g. Bruce Melodie live" onChange={(e) => set(i, "title", e.target.value)} aria-label="Title" />
          <button type="button" className="fabric-button fabric-button--ghost prg-ed__del" onClick={() => remove(i)} aria-label="Remove">✕</button>
          <textarea className="fabric-input prg-ed__desc" rows={2} maxLength={400} value={r.description || ""} placeholder="Short description (optional)" onChange={(e) => set(i, "description", e.target.value)} />
        </div>
      ))}
      <div className="prg-ed__actions">
        <button type="button" className="fabric-button fabric-button--secondary" onClick={add}>+ Add to the programme</button>
        {rows.length > 1 && <button type="button" className="fabric-button fabric-button--ghost" onClick={sort}>Sort by day and time</button>}
      </div>
      <style>{`
        .prg-ed { display: grid; gap: 12px; }
        .prg-ed__empty { margin: 0; color: #64748b; font-size: 13.5px; }
        .prg-ed__row { display: grid; grid-template-columns: 150px 110px 190px minmax(0,1fr) 40px; gap: 8px; padding: 10px; border: 1px solid #e2e8f0; border-radius: 10px; background: #f8fafc; }
        .prg-ed__desc { grid-column: 1 / -1; resize: vertical; }
        .prg-ed__del { padding: 0; }
        .prg-ed__actions { display: flex; gap: 10px; flex-wrap: wrap; }
        @media (max-width: 860px) { .prg-ed__row { grid-template-columns: 1fr 1fr; } .prg-ed__title { grid-column: 1 / -1; } }
      `}</style>
    </div>
  );
}
