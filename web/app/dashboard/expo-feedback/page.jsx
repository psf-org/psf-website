"use client";
// Step 16 (GUIDE-026): feedback from visitors and exhibitors, one exhibition (tab) at a time, 20 messages per page.
import { useCallback, useEffect, useState } from "react";
import { useApi } from "@/lib/api";
import "./expo-feedback.css";

const STATUS = [["new", "New"], ["read", "Read"], ["done", "Done"], ["", "All"], ["spam", "Spam"]];
const KIND = { idea: "Idea", praise: "Praise", problem: "Problem", question: "Question", exhibitor: "Wants to exhibit" };
const day = (d) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

export default function ExpoFeedbackPage() {
  const api = useApi();
  const [expos, setExpos] = useState(null);
  const [ev, setEv] = useState(null);
  const [status, setStatus] = useState("new");
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  const loadExpos = useCallback(() => api("/api/v1/admin/expo-feedback/expos").then((r) => {
    setExpos(r); setEv((cur) => cur ?? r[0]?.event_id ?? null);
  }).catch((e) => setError(e.message)), [api]);
  useEffect(() => { loadExpos(); }, [loadExpos]);

  const load = useCallback(() => {
    if (!ev) return;
    const q = new URLSearchParams({ event_id: ev, page, size: 20 });
    if (status) q.set("status", status);
    api(`/api/v1/admin/expo-feedback?${q}`).then(setData).catch((e) => setError(e.message));
  }, [api, ev, status, page]);
  useEffect(() => { setData(null); load(); }, [load]);

  async function patch(id, body) {
    try { await api(`/api/v1/admin/expo-feedback/${id}`, { method: "PATCH", body }); load(); loadExpos(); }
    catch (e) { setError(e.message); }
  }

  const pages = data ? Math.max(1, Math.ceil(data.total / data.size)) : 1;
  return (
    <div className="psf-page">
      <div className="psf-page__header">
        <h1 className="psf-page__title">Exhibition feedback</h1>
        <p className="psf-page__lead">What visitors and exhibitors send from each exhibition page (open from 60 days before until 30 days after the expo).</p>
      </div>
      {error && <div className="psf-auth__alert psf-auth__alert--error">{error}</div>}
      {expos && !expos.length && <p className="psf-page__note">No exhibition is open for feedback yet, and nothing has been received.</p>}
      {expos && expos.length > 0 && (
        <div className="xfa-tabs" role="tablist">
          {expos.map((x) => (
            <button key={x.event_id} role="tab" aria-selected={ev === x.event_id} className={`xfa-tab${ev === x.event_id ? " is-on" : ""}`}
              onClick={() => { setEv(x.event_id); setPage(1); }}>
              <b>{x.title_en}</b>
              <small>{day(x.starts_at)}{x.open ? " · open" : ""}{x.rating ? ` · ★ ${x.rating}` : ""}</small>
              {x.new > 0 && <span className="xfa-badge">{x.new}</span>}
              <span className="xfa-total">{x.total} total</span>
            </button>
          ))}
        </div>
      )}
      {ev && (
        <>
          <div className="xfa-status">
            {STATUS.map(([k, l]) => (
              <button key={k || "all"} className={status === k ? "is-on" : ""} onClick={() => { setStatus(k); setPage(1); }}>{l}</button>
            ))}
          </div>
          {!data && <p>Loading…</p>}
          {data && data.items.length === 0 && <p className="psf-page__note">Nothing here.</p>}
          <div className="xfa-list">
            {data?.items.map((m) => (
              <article key={m.feedback_id} className={`xfa-item xfa-item--${m.kind}${m.status === "new" ? " is-new" : ""}`}>
                <header>
                  <span className="xfa-kind">{KIND[m.kind]}</span>
                  {m.rating && <span className="xfa-stars">{"★".repeat(m.rating)}{"☆".repeat(5 - m.rating)}</span>}
                  <span className="xfa-when">{new Date(m.created_at).toLocaleString("en-GB")}</span>
                </header>
                <p className="xfa-msg">{m.message}</p>
                <p className="xfa-who">
                  {[m.name, m.organization, m.role !== "visitor" ? m.role : null].filter(Boolean).join(" · ") || "Anonymous visitor"}
                  {m.email && <> · <a href={`mailto:${m.email}`}>{m.email}</a></>}
                  {m.phone && <> · <a href={`tel:${m.phone}`}>{m.phone}</a></>}
                </p>
                <footer>
                  <input className="fabric-input" placeholder="Staff note (only staff see it)" defaultValue={m.staff_note || ""}
                    onBlur={(e) => e.target.value !== (m.staff_note || "") && patch(m.feedback_id, { staff_note: e.target.value })} />
                  {m.status !== "read" && m.status !== "done" && <button onClick={() => patch(m.feedback_id, { status: "read" })}>Mark read</button>}
                  {m.status !== "done" && <button onClick={() => patch(m.feedback_id, { status: "done" })}>Done</button>}
                  {m.status !== "spam" ? <button className="is-spam" onClick={() => patch(m.feedback_id, { status: "spam" })}>Spam</button>
                    : <button onClick={() => patch(m.feedback_id, { status: "new" })}>Not spam</button>}
                </footer>
              </article>
            ))}
          </div>
          {data && pages > 1 && (
            <div className="xfa-pager">
              <button disabled={page <= 1} onClick={() => setPage(page - 1)}>← Newer</button>
              <span>Page {page} of {pages}</span>
              <button disabled={page >= pages} onClick={() => setPage(page + 1)}>Older →</button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
