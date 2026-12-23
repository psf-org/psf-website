"use client";
import { useState } from "react";
import { uploadProgrammeImage } from "@/lib/events/api";

// GUIDE-031: day-by-day programme / line-up. Add the official opening, each artist and activity as they are confirmed;
// the public event page and /events/exhibitions show it the moment you save.
// GUIDE-031-Fix2: each line can have a photo (artist, speaker) and a link (their Instagram, YouTube…).
const KINDS = [
  ["opening", "Official opening"],
  ["artist", "Artist / live performance"],
  ["activity", "Activity"],
  ["closing", "Closing"],
  ["other", "Other highlight"],
];
const mediaSrc = (p) => (!p ? null : /^https?:\/\//.test(p) ? p : p.startsWith("/") ? p : `/${p}`);

export default function ProgrammeEditor({ value = [], onChange, startDate, eventId, token }) {
  const rows = value;
  const [busy, setBusy] = useState(null);
  const [err, setErr] = useState(null);
  const set = (i, k, v) => onChange(rows.map((r, j) => (j === i ? { ...r, [k]: v } : r)));
  const add = () => {
    const last = rows[rows.length - 1];
    onChange([...rows, { date: last?.date || (startDate || "").slice(0, 10), time: "", kind: "artist", title: "", description: "" }]);
  };
  const remove = (i) => onChange(rows.filter((_, j) => j !== i));
  const sort = () => onChange([...rows].sort((a, b) => `${a.date} ${a.time || "99:99"}`.localeCompare(`${b.date} ${b.time || "99:99"}`)));
  async function photo(i, file) {
    if (!file || !eventId) return;
    setErr(null);
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) { setErr("Use a JPEG, PNG or WebP picture."); return; }
    if (file.size > 10 * 1024 * 1024) { setErr("The picture is larger than 10 MB."); return; }
    setBusy(i);
    try { const r = await uploadProgrammeImage(token, eventId, file); set(i, "image", r.url); }
    catch (e) { setErr(e.body?.detail || e.message || "Upload failed"); }
    finally { setBusy(null); }
  }
  return (
    <div className="prg-ed">
      {rows.length === 0 && <p className="prg-ed__empty">Nothing yet. Add the official opening, then each artist or activity as soon as it is confirmed.</p>}
      {err && <p className="prg-ed__err">{err}</p>}
      {rows.map((r, i) => (
        <div key={i} className="prg-ed__row">
          <label className={`prg-ed__photo${r.image ? " has" : ""}`} title="Photo (optional): artist, speaker, activity">
            {r.image ? <img src={mediaSrc(r.image)} alt="" /> : <span>{busy === i ? "…" : "+ Photo"}</span>}
            <input type="file" accept="image/jpeg,image/png,image/webp" hidden disabled={busy !== null || !eventId}
              onChange={(e) => { photo(i, e.target.files?.[0]); e.target.value = ""; }} />
          </label>
          <div className="prg-ed__fields">
            <input type="date" className="fabric-input" value={r.date || ""} onChange={(e) => set(i, "date", e.target.value)} aria-label="Day" />
            <input type="time" className="fabric-input" value={r.time || ""} onChange={(e) => set(i, "time", e.target.value)} aria-label="Time (optional)" />
            <select className="fabric-input" value={r.kind || "other"} onChange={(e) => set(i, "kind", e.target.value)} aria-label="Type">
              {KINDS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
            <input className="fabric-input prg-ed__title" value={r.title || ""} maxLength={120} placeholder="e.g. Bruce Melodie live" onChange={(e) => set(i, "title", e.target.value)} aria-label="Title" />
            <textarea className="fabric-input prg-ed__desc" rows={2} maxLength={400} value={r.description || ""} placeholder="Short description (optional)" onChange={(e) => set(i, "description", e.target.value)} />
            <input className="fabric-input prg-ed__link" value={r.link || ""} maxLength={300} placeholder="Link (optional): https://instagram.com/…" onChange={(e) => set(i, "link", e.target.value)} aria-label="Link" />
          </div>
          <div className="prg-ed__side">
            {r.image && <button type="button" className="fabric-button fabric-button--ghost" onClick={() => set(i, "image", "")} title="Remove the photo">No photo</button>}
            <button type="button" className="fabric-button fabric-button--ghost prg-ed__del" onClick={() => remove(i)} aria-label="Remove this line">✕</button>
          </div>
        </div>
      ))}
      <div className="prg-ed__actions">
        <button type="button" className="fabric-button fabric-button--secondary" onClick={add}>+ Add to the programme</button>
        {rows.length > 1 && <button type="button" className="fabric-button fabric-button--ghost" onClick={sort}>Sort by day and time</button>}
      </div>
      <style>{`
        .prg-ed { display: grid; gap: 12px; }
        .prg-ed__empty { margin: 0; color: #64748b; font-size: 13.5px; }
        .prg-ed__err { margin: 0; color: #b91c1c; font-size: 13.5px; }
        .prg-ed__row { display: grid; grid-template-columns: 84px minmax(0,1fr) auto; gap: 12px; padding: 10px; border: 1px solid #e2e8f0; border-radius: 10px; background: #f8fafc; align-items: start; }
        .prg-ed__photo { width: 84px; height: 84px; border-radius: 10px; border: 1px dashed #94a3b8; display: grid; place-items: center; cursor: pointer; overflow: hidden; background: #fff; font-size: 12px; color: #475569; }
        .prg-ed__photo.has { border-style: solid; }
        .prg-ed__photo img { width: 100%; height: 100%; object-fit: cover; }
        .prg-ed__fields { display: grid; grid-template-columns: 150px 110px 190px minmax(0,1fr); gap: 8px; }
        .prg-ed__desc { grid-column: 1 / 4; resize: vertical; }
        .prg-ed__link { grid-column: 4; align-self: start; }
        .prg-ed__side { display: grid; gap: 6px; }
        .prg-ed__del { padding: 0 10px; }
        .prg-ed__actions { display: flex; gap: 10px; flex-wrap: wrap; }
        @media (max-width: 960px) { .prg-ed__fields { grid-template-columns: 1fr 1fr; } .prg-ed__title, .prg-ed__desc, .prg-ed__link { grid-column: 1 / -1; } }
        @media (max-width: 560px) { .prg-ed__row { grid-template-columns: 64px minmax(0,1fr); } .prg-ed__photo { width: 64px; height: 64px; } .prg-ed__side { grid-column: 1 / -1; display: flex; } }
      `}</style>
    </div>
  );
}
