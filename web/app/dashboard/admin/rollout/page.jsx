"use client";
// Menu rollout (GUIDE-023): the super admin opens dashboard pages to staff one at a time, so nobody gets every
// feature at once. "Preview" = only super admins and the testers listed see the page; everyone else gets
// "This page is not open yet". "Open" = everyone who has the privilege sees it. Each change is in the audit log.
import { useMemo, useState } from "react";
import { fmtDateTime, useApi } from "@/lib/api";
import { Alert, Loading, useLoad } from "@/components/ui/kit";
import "./rollout.css";

function Row({ item, onSaved }) {
  const api = useApi();
  const [testers, setTesters] = useState(item.testers.join(", "));
  const [note, setNote] = useState(item.note || "");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const dirty = testers !== item.testers.join(", ") || note !== (item.note || "");

  const save = async (isOpen) => {
    setBusy(true); setErr("");
    try {
      const body = { is_open: isOpen, testers: testers.split(/[\s,;]+/).filter(Boolean), note: note || null };
      onSaved(await api(`/api/v1/admin/access/rollout/${item.key}`, { method: "PUT", body }));
    } catch (x) { setErr(x.message); }
    setBusy(false);
  };

  return (
    <li className={`rol__row${item.is_open ? " is-open" : ""}`}>
      <div className="rol__main">
        <div className="rol__title">
          <b>{item.label}</b>
          <span className={`rol__pill${item.is_open ? " is-open" : ""}`}>{item.is_open ? "Open to staff" : "Preview"}</span>
          {item.source === "default" && <span className="rol__src" title="Not changed here yet: the default from api/.env applies">default</span>}
        </div>
        <code className="rol__href">{item.href}</code>
        {item.updated_at && <small className="rol__meta">Changed {fmtDateTime(item.updated_at)}{item.updated_by_name ? ` by ${item.updated_by_name}` : ""}</small>}
        {err && <Alert>{err}</Alert>}
      </div>
      <div className={`rol__ctl${item.is_open ? " is-compact" : ""}`}>
        {!item.is_open && (
          <label className="rol__field">
            <span>Testers (usernames)</span>
            <input value={testers} onChange={(e) => setTesters(e.target.value)} placeholder="e.g. william.buningwire, ruth.bayera" />
          </label>
        )}
        {!item.is_open && (
          <label className="rol__field">
            <span>Note</span>
            <input value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} placeholder="Why, or what to test" />
          </label>
        )}
        {item.is_open && item.note && <small className="rol__meta">{item.note}</small>}
        <div className="rol__btns">
          {item.is_open ? (
            <button type="button" className="fabric-button fabric-button--ghost" disabled={busy} onClick={() => save(false)}>Back to preview</button>
          ) : (
            <>
              {dirty && <button type="button" className="fabric-button fabric-button--ghost" disabled={busy} onClick={() => save(false)}>Save testers</button>}
              <button type="button" className="fabric-button fabric-button--primary" disabled={busy} onClick={() => save(true)}>Open to staff</button>
            </>
          )}
        </div>
      </div>
    </li>
  );
}

export default function RolloutPage() {
  const state = useLoad("/api/v1/admin/access/rollout");
  const [over, setOver] = useState({});
  const [filter, setFilter] = useState("all");
  const [q, setQ] = useState("");

  const items = useMemo(() => (state.data?.items || []).map((i) => over[i.key] || i), [state.data, over]);
  const shown = items.filter((i) => (filter === "all" || (filter === "open" ? i.is_open : !i.is_open))
    && (!q || `${i.label} ${i.href} ${i.group_label}`.toLowerCase().includes(q.toLowerCase())));
  const groups = shown.reduce((acc, i) => { (acc[i.group_label] ||= []).push(i); return acc; }, {});
  const nOpen = items.filter((i) => i.is_open).length;

  return (
    <div className="psf-page rol">
      <div className="psf-page__header">
        <h1 className="psf-page__title">Menu rollout</h1>
        <p className="psf-page__lead">
          Open dashboard pages to staff step by step. A page in <b>Preview</b> is seen only by super admins and the testers
          you name; other staff see &ldquo;This page is not open yet&rdquo;. <b>Open</b> pages show to everyone who has the right
          privilege (privileges still decide who sees what). Changes apply the next time a person loads the dashboard.
        </p>
      </div>
      <div className="rol__bar">
        <div className="rol__tabs" role="tablist">
          {[["all", `All (${items.length})`], ["open", `Open (${nOpen})`], ["preview", `Preview (${items.length - nOpen})`]].map(([k, l]) => (
            <button key={k} type="button" role="tab" aria-selected={filter === k} className={filter === k ? "is-on" : ""} onClick={() => setFilter(k)}>{l}</button>
          ))}
        </div>
        <input className="rol__search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a page" />
      </div>
      <Loading state={state}>{() => (
        <div className="rol__groups">
          {Object.entries(groups).map(([g, list]) => (
            <section key={g} className="psf-profile__section rol__group">
              <h2 className="psf-profile__section-title">{g}</h2>
              <ul className="rol__list">
                {list.map((i) => <Row key={`${i.key}-${i.updated_at || ""}-${i.is_open}`} item={i} onSaved={(n) => setOver((p) => ({ ...p, [n.key]: n }))} />)}
              </ul>
            </section>
          ))}
          {!shown.length && <p className="psf-page__note">No page matches.</p>}
        </div>
      )}</Loading>
    </div>
  );
}
