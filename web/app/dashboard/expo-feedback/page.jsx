"use client";
// Step 16 (GUIDE-026): feedback from visitors and exhibitors, one exhibition (tab) at a time, 20 messages per page.
import { useCallback, useEffect, useState } from "react";
import { useApi } from "@/lib/api";
import QrShareCard from "@/components/events/QrShareCard";
import "./expo-feedback.css";

const STATUS = [["new", "New"], ["read", "Read"], ["done", "Done"], ["", "All"], ["spam", "Spam"]];
const KIND = { idea: "Idea", praise: "Praise", problem: "Problem", question: "Question", exhibitor: "Wants to exhibit" };
// GUIDE-031-Fix2: the exhibition survey answers, in plain words
const BIZ = { yes: "Worth it: yes, it paid off", partly: "Worth it: partly", not_yet: "Worth it: not yet" };
const GAPS = { more_visitors: "more visitors", stand_location: "a better stand spot", promotion: "more promotion", buyer_meetings: "meetings with buyers", logistics: "logistics", other: "something else" };
const GAINS = { customers: "new customers", contacts: "useful contacts", partners: "partners", visibility: "visibility", learning: "ideas & learning" };
const CAT = { ordinary: "Ordinary", indashyikirwa: "Indashyikirwa", golden_circle: "Golden Circle", association: "through association / chamber", not_sure: "category not known" };
function Survey({ m, questions = [] }) {
  const rows = [];
  if (m.improve) rows.push(["To improve", m.improve]);
  if (m.biz_return) rows.push(["Business", BIZ[m.biz_return] + (m.biz_gaps?.length ? ` · would have helped: ${m.biz_gaps.map((g) => GAPS[g]).join(", ")}` : "")]);
  if (m.biz_gains?.length) rows.push(["Gained", m.biz_gains.map((g) => GAINS[g]).join(", ")]);
  if (m.psf_member) rows.push(["PSF member", m.psf_member === "yes" ? `Yes${m.member_category ? ` (${CAT[m.member_category]})` : ""}` : `${m.psf_member === "no" ? "No" : "Not sure"}${m.join_interest === true ? " · wants to know how to join" : m.join_interest === false ? " · not now" : ""}`]);
  if (m.psf_knowledge) rows.push(["Knows about PSF", m.psf_knowledge]);
  for (const [k, v] of Object.entries(m.extra_answers || {})) rows.push([questions.find((q) => q.id === k)?.q || k, v]);
  if (!rows.length) return null;
  return <dl className="xfa-survey">{rows.map(([k, v], i) => <div key={i}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>;
}
const day = (d) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

export default function ExpoFeedbackPage() {
  const api = useApi();
  const [expos, setExpos] = useState(null);
  const [ev, setEv] = useState(null);
  const [status, setStatus] = useState("new");
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [showQr, setShowQr] = useState(false);
  const [form, setForm] = useState(null);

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
  const cur = (expos || []).find((x) => x.event_id === ev) || null;
  useEffect(() => {   // the event's own survey questions, to label the answers
    if (!cur?.slug) return;
    fetch(`/api/v1/public/events/${cur.slug}`).then((r) => (r.ok ? r.json() : null)).then((d) => setForm(d?.feedback_form || null)).catch(() => setForm(null));
  }, [cur?.slug]);

  async function patch(id, body) {
    try { await api(`/api/v1/admin/expo-feedback/${id}`, { method: "PATCH", body }); load(); loadExpos(); }
    catch (e) { setError(e.message); }
  }

  const pages = data ? Math.max(1, Math.ceil(data.total / data.size)) : 1;
  return (
    <div className="psf-page">
      <div className="psf-page__header">
        <h1 className="psf-page__title">Event feedback</h1>
        <p className="psf-page__lead">What visitors, exhibitors and participants send from each event page (open from 60 days before until 30 days after the event). Exhibitions also have the short survey: worth it for business, what was missing, PSF membership.</p>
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
          <div className="xfa-share">
            <button type="button" className="fabric-button fabric-button--ghost" onClick={() => setShowQr((v) => !v)}>{showQr ? "Hide QR share card" : "QR share card (image / PDF)"}</button>
          </div>
          {showQr && cur && <QrShareCard ev={cur} />}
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
                <Survey m={m} questions={form?.extra || []} />
                <p className="xfa-who">
                  {[m.name, m.organization, m.role !== "visitor" ? m.role : null].filter(Boolean).join(" · ") || "Anonymous visitor"}
                  {m.lang && m.lang !== "en" && <> · {m.lang.toUpperCase()}</>}
                  {m.sms_thanked_at && <> · thank-you SMS sent</>}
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
