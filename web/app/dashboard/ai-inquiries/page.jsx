"use client";

import { useState } from "react";
import { fmtDateTime, useApi } from "@/lib/api";
import { Alert, Bars, Loading, Modal, useLoad } from "@/components/ui/kit";
import Icon from "@/components/ui/Icon";

const SOURCE = { builtin: ["Answered automatically", "green"], learned: ["Answered from staff answers", "blue"], memory: ["Answered from AI memory", "blue"], content: ["Pointed to site content", "green"], "local-ai": ["Written by PSF AI (on our server)", "blue"], remote: ["Answered by PSF AI", "blue"], fallback: ["No answer yet", "orange"] };
const FILTERS = [["", "All"], ["new", "Needs an answer"], ["auto_answered", "Answered automatically"], ["answered", "Answered by staff"], ["closed", "Closed"]];

function AnswerBox({ q, onDone }) {
  const api = useApi();
  const [text, setText] = useState(q.answer || q.auto_answer || "");
  const [reuse, setReuse] = useState(q.is_reusable || !q.answer);
  const [err, setErr] = useState("");
  const save = async (status) => {
    setErr("");
    try {
      await api(`/api/v1/admin/ai-inquiries/${q.inquiry_id}/answer`, { method: "PUT", body: { answer: text, is_reusable: reuse, status } });
      onDone();
    } catch (x) {
      setErr(x.message);
    }
  };
  return (
    <div className="ui-form">
      <div className="ui-card" style={{ background: "var(--surface-2)" }}>
        <p className="ui-muted" style={{ fontSize: 12 }}>{q.submitter_name || "Visitor"}{q.submitter_email ? ` · ${q.submitter_email}` : ""} · {fmtDateTime(q.created_at)} · {q.language}</p>
        <p style={{ fontWeight: 600, marginTop: 4 }}>{q.question}</p>
        {q.context_url && <p className="ui-muted" style={{ fontSize: 12 }}>Asked on {q.context_url}</p>}
      </div>
      {q.auto_answer && <p className="ui-muted">Automatic answer ({SOURCE[q.answer_source]?.[0] || q.answer_source}, confidence {Math.round((q.confidence || 0) * 100)}%) is pre-filled below. Correct it if needed.</p>}
      <label className="ui-field">Answer<textarea style={{ minHeight: 160 }} maxLength={4000} value={text} onChange={(e) => setText(e.target.value)} /></label>
      <label className="ui-check"><input type="checkbox" checked={reuse} onChange={(e) => setReuse(e.target.checked)} />Reuse this answer for similar questions</label>
      {q.submitter_email && <p className="ui-muted">Reply to the visitor by email from your PSF mailbox; this page records the answer.</p>}
      <Alert>{err}</Alert>
      <div className="ui-toolbar">
        <button className="ui-btn" disabled={text.trim().length < 5} onClick={() => save("answered")}><Icon name="check" /> Save answer</button>
        <button className="ui-btn ui-btn--ghost" disabled={text.trim().length < 5} onClick={() => save("closed")}>Save and close</button>
      </div>
    </div>
  );
}

export default function AssistantQuestions() {
  const [status, setStatus] = useState("new");
  const [page, setPage] = useState(1);
  const st = useLoad(`/api/v1/admin/ai-inquiries?page=${page}&size=30${status ? `&status=${status}` : ""}`);
  const stats = useLoad("/api/v1/admin/ai-inquiries/stats");
  const [open, setOpen] = useState(null);
  const s = stats.data;
  return (
    <div className="ui-page">
      <header className="ui-head">
        <div>
          <span className="ui-kicker">Engagement</span>
          <h1>Assistant questions</h1>
          <p>Everything visitors asked "Ask PSF". Answer the ones it couldn't, correct automatic answers, and mark good answers for reuse so the assistant improves.</p>
        </div>
      </header>
      {s && (
        <div className="ui-grid ui-grid--4">
          <div className="ui-stat ui-stat--good"><span className="ui-stat__label">Answered automatically</span><span className="ui-stat__value">{Object.entries(s.by_source).filter(([k]) => k !== "fallback" && k !== "unanswered").reduce((n, [, v]) => n + v, 0)}</span></div>
          <div className="ui-stat ui-stat--warn"><span className="ui-stat__label">Without an answer</span><span className="ui-stat__value">{s.by_source.fallback || 0}</span></div>
          <div className="ui-stat"><span className="ui-stat__label">Reusable staff answers</span><span className="ui-stat__value">{s.reusable_answers}</span></div>
          <div className="ui-card"><div className="ui-stat__label" style={{ marginBottom: 8 }}>Top topics</div><Bars data={s.top_topics.slice(0, 5).map((t) => ({ label: t.topic, value: t.count }))} /></div>
        </div>
      )}
      <div className="ui-chips">{FILTERS.map(([k, l]) => <button key={k || "all"} className="ui-chip" aria-pressed={status === k} onClick={() => { setStatus(k); setPage(1); }}>{l}</button>)}</div>
      <Loading state={st}>
        {(d) => (
          <section className="ui-card ui-card--flush">
            <div className="ui-table-wrap">
              <table className="ui-table">
                <thead><tr><th>Question</th><th>Result</th><th>Topic</th><th>Asked</th><th /></tr></thead>
                <tbody>
                  {d.items.map((q) => {
                    const [label, tone] = q.answer ? ["Answered by staff", "green"] : SOURCE[q.answer_source] || ["Not processed", ""];
                    return (
                      <tr key={q.inquiry_id}>
                        <td style={{ maxWidth: 420 }}><b>{q.question}</b>{q.submitter_email && <div className="ui-muted">{q.submitter_email}</div>}</td>
                        <td><span className={`ui-badge ui-badge--${tone}`}>{label}</span>{q.is_reusable && <span className="ui-badge" style={{ marginLeft: 6 }}>reused</span>}</td>
                        <td>{q.topic || "–"}</td>
                        <td style={{ whiteSpace: "nowrap" }}>{fmtDateTime(q.created_at)}</td>
                        <td><button className="ui-btn ui-btn--ghost ui-btn--sm" onClick={() => setOpen(q)}><Icon name="edit" /> {q.answer ? "Edit" : "Answer"}</button></td>
                      </tr>
                    );
                  })}
                  {!d.items.length && <tr><td colSpan={5} className="ui-empty">Nothing here.</td></tr>}
                </tbody>
              </table>
            </div>
            {d.pages > 1 && (
              <div className="ui-toolbar" style={{ padding: 14, justifyContent: "flex-end" }}>
                <button className="ui-btn ui-btn--ghost ui-btn--sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
                <span className="ui-muted">Page {d.page} of {d.pages}</span>
                <button className="ui-btn ui-btn--ghost ui-btn--sm" disabled={page >= d.pages} onClick={() => setPage(page + 1)}>Next</button>
              </div>
            )}
          </section>
        )}
      </Loading>
      {open && <Modal title="Answer question" wide onClose={() => setOpen(null)}><AnswerBox q={open} onDone={() => { setOpen(null); st.reload(); stats.reload(); }} /></Modal>}
    </div>
  );
}
