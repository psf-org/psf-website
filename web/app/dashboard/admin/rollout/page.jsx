"use client";
// Menu rollout (GUIDE-024: "make it simple"): for each dashboard page choose who sees it:
//   Everyone · Hidden · Only some departments.  Super admins always see every page.
import { useMemo, useState } from "react";
import { useApi } from "@/lib/api";
import { Alert, Loading, useLoad } from "@/components/ui/kit";
import "./rollout.css";

const WHO = [["everyone", "Everyone"], ["departments", "Some departments"], ["hidden", "Hidden"]];

function Row({ item, depts, onSaved }) {
  const api = useApi();
  const [who, setWho] = useState(item.who);
  const [sel, setSel] = useState(item.departments);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  async function save(nextWho, nextSel) {
    if (nextWho === "departments" && !nextSel.length) return;   // wait until one is ticked
    setBusy(true); setErr("");
    try {
      onSaved(await api(`/api/v1/admin/access/rollout/${item.key}`, { method: "PUT", body: { who: nextWho, departments: nextSel } }));
    } catch (x) { setErr(x.message); }
    setBusy(false);
  }
  const choose = (w) => { setWho(w); save(w, sel); };
  const toggle = (code) => {
    const next = sel.includes(code) ? sel.filter((c) => c !== code) : [...sel, code];
    setSel(next); save("departments", next);
  };

  return (
    <li className="rol__row">
      <div className="rol__page"><b>{item.label}</b><code>{item.href}</code></div>
      <div className="rol__seg" role="radiogroup" aria-label={`Who sees ${item.label}`}>
        {WHO.map(([k, l]) => (
          <button key={k} type="button" role="radio" aria-checked={who === k} className={`is-${k}${who === k ? " is-on" : ""}`}
            disabled={busy} onClick={() => choose(k)}>{l}</button>
        ))}
      </div>
      {who === "departments" && (
        <div className="rol__depts">
          {depts.map((d) => (
            <label key={d.code} className={sel.includes(d.code) ? "is-on" : ""}>
              <input type="checkbox" checked={sel.includes(d.code)} disabled={busy} onChange={() => toggle(d.code)} />{d.name}
            </label>
          ))}
          {!sel.length && <small>Tick at least one department.</small>}
        </div>
      )}
      {err && <div className="rol__err"><Alert>{err}</Alert></div>}
    </li>
  );
}

export default function RolloutPage() {
  const state = useLoad("/api/v1/admin/access/rollout");
  const [over, setOver] = useState({});
  const [q, setQ] = useState("");
  const items = useMemo(() => (state.data?.items || []).map((i) => over[i.key] || i), [state.data, over]);
  const shown = items.filter((i) => !q || `${i.label} ${i.group_label}`.toLowerCase().includes(q.toLowerCase()));
  const groups = shown.reduce((acc, i) => { (acc[i.group_label] ||= []).push(i); return acc; }, {});

  return (
    <div className="psf-page rol">
      <div className="psf-page__header rol__head">
        <div>
          <h1 className="psf-page__title">Menu rollout</h1>
          <p className="psf-page__lead">Choose who sees each page. Saved as soon as you click. Super admins always see everything.</p>
        </div>
        <input className="rol__search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a page" />
      </div>
      <Loading state={state}>{(d) => (
        <div className="rol__groups">
          {Object.entries(groups).map(([g, list]) => (
            <section key={g} className="rol__group">
              <h2>{g}</h2>
              <ul>{list.map((i) => <Row key={i.key} item={i} depts={d.departments} onSaved={(n) => setOver((p) => ({ ...p, [n.key]: n }))} />)}</ul>
            </section>
          ))}
        </div>
      )}</Loading>
    </div>
  );
}
