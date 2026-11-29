"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { fmtDate, useApi } from "@/lib/api";
import { Alert, Loading, Modal, useLoad } from "@/components/ui/kit";
import Icon from "@/components/ui/Icon";
import { STATUS, TYPES } from "./labels";

const today = () => new Date().toISOString().slice(0, 10);
const EMPTY = { entry_date: today(), entry_type: "task", title: "", details: "", outcome: "", status: "done", hours: "" };
const weekStart = (d) => {
  const x = new Date(`${d}T12:00:00`);
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
  return x.toISOString().slice(0, 10);
};

function EntryForm({ initial, onSaved, onCancel }) {
  const api = useApi();
  const [f, setF] = useState(initial);
  const [err, setErr] = useState("");
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const submit = async (e) => {
    e.preventDefault();
    setErr("");
    const body = { ...f, hours: f.hours === "" ? null : Number(f.hours) };
    delete body.entry_id;
    delete body.updated_at;
    try {
      const r = initial.entry_id ? await api(`/api/v1/me/work-entries/${initial.entry_id}`, { method: "PUT", body })
        : await api("/api/v1/me/work-entries", { method: "POST", body });
      onSaved(r);
      if (!initial.entry_id) setF({ ...EMPTY, entry_date: f.entry_date, entry_type: f.entry_type });
    } catch (x) {
      setErr(x.message);
    }
  };
  return (
    <form className="ui-form" onSubmit={submit}>
      <label className="ui-field">What did you do or work on?<input required minLength={3} maxLength={200} value={f.title} onChange={set("title")} placeholder="e.g. Met RDB on export permit delays" /></label>
      <div className="ui-row">
        <label className="ui-field">Date<input type="date" required value={f.entry_date} onChange={set("entry_date")} /></label>
        <label className="ui-field">Type<select value={f.entry_type} onChange={set("entry_type")}>{Object.entries(TYPES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
        <label className="ui-field">Status<select value={f.status} onChange={set("status")}>{Object.entries(STATUS).map(([k, [l]]) => <option key={k} value={k}>{l}</option>)}</select></label>
        <label className="ui-field">Hours <small>optional</small><input type="number" min="0.25" max="24" step="0.25" value={f.hours ?? ""} onChange={set("hours")} /></label>
      </div>
      <label className="ui-field">Details <small>optional</small><textarea maxLength={4000} value={f.details} onChange={set("details")} /></label>
      <label className="ui-field">Result or next step <small>optional</small><input maxLength={2000} value={f.outcome} onChange={set("outcome")} /></label>
      <Alert>{err}</Alert>
      <div className="ui-toolbar">
        <button className="ui-btn"><Icon name={initial.entry_id ? "check" : "plus"} /> {initial.entry_id ? "Save changes" : "Add to log"}</button>
        {onCancel && <button type="button" className="ui-btn ui-btn--ghost" onClick={onCancel}>Cancel</button>}
      </div>
    </form>
  );
}

export default function WorkLog() {
  const api = useApi();
  const [range, setRange] = useState(30);
  const from = useMemo(() => new Date(Date.now() - range * 864e5).toISOString().slice(0, 10), [range]);
  const st = useLoad(`/api/v1/me/work-entries?date_from=${from}&limit=1000`);
  const [edit, setEdit] = useState(null);
  const [filter, setFilter] = useState("");
  const items = (st.data?.items || []).filter((i) => !filter || i.status === filter);
  const weeks = useMemo(() => items.reduce((acc, i) => {
    const k = weekStart(i.entry_date);
    (acc[k] = acc[k] || []).push(i);
    return acc;
  }, {}), [items]);
  const done = items.filter((i) => i.status === "done").length;
  const hours = items.reduce((a, i) => a + (i.hours || 0), 0);
  const remove = async (i) => {
    if (!window.confirm(`Delete "${i.title}"?`)) return;
    await api(`/api/v1/me/work-entries/${i.entry_id}`, { method: "DELETE" });
    st.reload();
  };

  return (
    <div className="ui-page">
      <header className="ui-head">
        <div>
          <span className="ui-kicker">Work & reports</span>
          <h1>My work log</h1>
          <p>Note what you do as you go. Your weekly, monthly, quarterly and yearly reports are built from this log.</p>
        </div>
        <div className="ui-head__actions"><Link className="ui-btn ui-btn--accent" href="/dashboard/work/reports"><Icon name="file" /> Make a report</Link></div>
      </header>
      <div className="ui-split">
        <div className="ui-page">
          <div className="ui-grid ui-grid--3">
            <div className="ui-stat"><span className="ui-stat__label">Entries</span><span className="ui-stat__value">{items.length}</span><span className="ui-stat__hint">last {range} days</span></div>
            <div className="ui-stat ui-stat--good"><span className="ui-stat__label">Done</span><span className="ui-stat__value">{done}</span></div>
            <div className="ui-stat"><span className="ui-stat__label">Hours logged</span><span className="ui-stat__value">{Math.round(hours * 10) / 10}</span></div>
          </div>
          <div className="ui-toolbar">
            <div className="ui-chips">{[7, 30, 90, 365].map((d) => <button key={d} className="ui-chip" aria-pressed={range === d} onClick={() => setRange(d)}>{d === 365 ? "1 year" : `${d} days`}</button>)}</div>
            <div className="ui-chips">
              <button className="ui-chip" aria-pressed={!filter} onClick={() => setFilter("")}>All</button>
              {Object.entries(STATUS).map(([k, [l]]) => <button key={k} className="ui-chip" aria-pressed={filter === k} onClick={() => setFilter(k)}>{l}</button>)}
            </div>
          </div>
          <Loading state={st}>
            {() => Object.keys(weeks).length ? Object.entries(weeks).map(([w, list]) => (
              <section key={w} className="ui-card">
                <div className="ui-card__head"><h3>Week of {fmtDate(w)}</h3><span className="ui-muted">{list.length} entr{list.length === 1 ? "y" : "ies"}</span></div>
                <div className="ui-list">
                  {list.map((i) => (
                    <div key={i.entry_id} style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
                      <div style={{ minWidth: 64 }} className="ui-muted">{fmtDate(i.entry_date, { weekday: "short", day: "numeric" })}</div>
                      <div style={{ flex: 1 }}>
                        <b>{i.title}</b>
                        <div className="ui-chips" style={{ marginTop: 4 }}>
                          <span className="ui-badge">{TYPES[i.entry_type]}</span>
                          <span className={`ui-badge ui-badge--${STATUS[i.status][1]}`}>{STATUS[i.status][0]}</span>
                          {i.hours && <span className="ui-badge">{i.hours} h</span>}
                        </div>
                        {i.details && <p className="ui-muted" style={{ marginTop: 6 }}>{i.details}</p>}
                        {i.outcome && <p style={{ marginTop: 4 }}>→ {i.outcome}</p>}
                      </div>
                      <button className="ui-btn ui-btn--ghost ui-btn--icon ui-btn--sm" onClick={() => setEdit(i)} aria-label="Edit"><Icon name="edit" /></button>
                      <button className="ui-btn ui-btn--danger ui-btn--icon ui-btn--sm" onClick={() => remove(i)} aria-label="Delete"><Icon name="trash" /></button>
                    </div>
                  ))}
                </div>
              </section>
            )) : <div className="ui-card ui-empty">Nothing logged yet. Add your first activity on the right.</div>}
          </Loading>
        </div>
        <section className="ui-card ui-sticky">
          <div className="ui-card__head"><h2>Add activity</h2></div>
          <EntryForm initial={EMPTY} onSaved={() => st.reload()} />
        </section>
      </div>
      {edit && (
        <Modal title="Edit activity" onClose={() => setEdit(null)}>
          <EntryForm initial={{ ...edit, hours: edit.hours ?? "" }} onSaved={() => { setEdit(null); st.reload(); }} onCancel={() => setEdit(null)} />
        </Modal>
      )}
    </div>
  );
}
