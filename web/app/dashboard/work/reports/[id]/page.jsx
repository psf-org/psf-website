"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { fmtDate, fmtDateTime, useApi } from "@/lib/api";
import { useAuth } from "@/lib/auth/context";
import { Alert, Loading, Modal, useLoad } from "@/components/ui/kit";
import Icon from "@/components/ui/Icon";
import { REPORT_STATUS } from "../../labels";
import "./report.css";

function ShareBox({ report, onDone }) {
  const api = useApi();
  const status = useLoad("/api/v1/integrations/m365/status");
  const [to, setTo] = useState("");
  const [msg, setMsg] = useState({ ok: "", err: "" });
  const share = async (channel) => {
    setMsg({ ok: "", err: "" });
    try {
      const r = await api(`/api/v1/me/reports/${report.report_id}/share`, { method: "POST", body: { channel, to: to.split(/[,\s]+/).filter(Boolean) } });
      setMsg({ ok: `Shared (${r.shared_to}).`, err: "" });
      onDone();
    } catch (e) {
      setMsg({ ok: "", err: e.message });
    }
  };
  const s = status.data || {};
  return (
    <div className="ui-form">
      {!s.connected && <Alert kind="info">Microsoft 365 is not connected yet. Until it is, use Print → Save as PDF and attach the file in Outlook or Teams.</Alert>}
      <label className="ui-field">Send by Outlook to <small>emails separated by commas; empty sends it to yourself</small><input value={to} onChange={(e) => setTo(e.target.value)} placeholder="supervisor@psf.org.rw" /></label>
      <div className="ui-toolbar">
        <button className="ui-btn" disabled={!s.email} onClick={() => share("email")}><Icon name="send" /> Send by Outlook</button>
        <button className="ui-btn ui-btn--ghost" disabled={!s.teams} onClick={() => share("teams")}><Icon name="share" /> Post to Teams channel</button>
      </div>
      <Alert kind="ok">{msg.ok}</Alert>
      <Alert>{msg.err}</Alert>
    </div>
  );
}

export default function ReportPage({ params }) {
  const { id } = use(params);
  const api = useApi();
  const { user } = useAuth();
  const st = useLoad(`/api/v1/reports/${id}`);
  const [r, setR] = useState(null);
  const [msg, setMsg] = useState({ ok: "", err: "" });
  const [share, setShare] = useState(false);
  const [review, setReview] = useState("");
  const [signing, setSigning] = useState(null);
  const [pin, setPin] = useState("");
  const keyState = useLoad("/api/v1/me/signing-key");
  useEffect(() => {
    if (st.data) setR(st.data);
  }, [st.data]);
  if (!r) return <Loading state={st}>{() => null}</Loading>;

  const mine = r.user_id === user.user_id;
  const editable = mine && (r.status === "draft" || r.status === "returned");
  const canReview = !mine && r.status === "submitted" && user.privileges?.includes("report_review");
  const c = r.content;
  const setNote = (key, note) => setR({ ...r, content: { ...c, sections: c.sections.map((s) => (s.key === key ? { ...s, note } : s)) } });
  const act = async (fn, ok) => {
    setMsg({ ok: "", err: "" });
    try {
      const out = await fn();
      if (out) setR(out);
      setMsg({ ok, err: "" });
    } catch (e) {
      setMsg({ ok: "", err: e.message });
    }
  };
  const save = () => act(() => api(`/api/v1/me/reports/${r.report_id}`, { method: "PATCH", body: { title: r.title, summary: c.summary, notes: Object.fromEntries(c.sections.map((s) => [s.key, s.note || ""])) } }), "Saved.");
  const hasKey = keyState.data?.exists;
  const doSubmit = (p) => act(async () => {
    await api(`/api/v1/me/reports/${r.report_id}`, { method: "PATCH", body: { title: r.title, summary: c.summary, notes: Object.fromEntries(c.sections.map((x) => [x.key, x.note || ""])) } });
    return api(`/api/v1/me/reports/${r.report_id}/submit`, { method: "POST", body: { pin: p || null } });
  }, p ? "Signed and submitted for review." : "Submitted for review.");
  const doDecide = (decision, p) => act(() => api(`/api/v1/work/review/${r.report_id}`, { method: "POST", body: { decision, note: review, pin: p || null } }),
    decision === "approve" ? (p ? "Approved and signed." : "Approved.") : "Returned to the author.");
  const submit = () => (hasKey ? setSigning({ kind: "submit" }) : doSubmit(null));
  const decide = (decision) => (decision === "approve" && hasKey ? setSigning({ kind: "approve" }) : doDecide(decision, null));
  const confirmSign = async (e) => {
    e.preventDefault();
    const p = pin;
    setPin("");
    const kind = signing.kind;
    setSigning(null);
    if (kind === "submit") await doSubmit(p);
    else await doDecide("approve", p);
  };

  return (
    <div className="ui-page">
      <div className="ui-toolbar rp-noprint">
        <Link href={mine ? "/dashboard/work/reports" : "/dashboard/work/review"} className="ui-btn ui-btn--ghost">← Back</Link>
        <span className={`ui-badge ui-badge--${REPORT_STATUS[r.status][1]}`}>{REPORT_STATUS[r.status][0]}</span>
        <span style={{ flex: 1 }} />
        <button className="ui-btn ui-btn--ghost" onClick={() => window.print()}><Icon name="printer" /> Print / PDF</button>
        {mine && r.status !== "draft" && <button className="ui-btn ui-btn--ghost" onClick={() => setShare(true)}><Icon name="share" /> Share</button>}
        {editable && <button className="ui-btn ui-btn--ghost" onClick={save}><Icon name="check" /> Save</button>}
        {editable && <button className="ui-btn ui-btn--accent" onClick={submit}><Icon name="send" /> Submit</button>}
      </div>
      <Alert kind="ok">{msg.ok}</Alert>
      <Alert>{msg.err}</Alert>
      {r.status === "returned" && r.review_note && <Alert kind="warn"><b>Returned by {r.reviewer}:</b> {r.review_note}</Alert>}

      <article className="rp">
        <header className="rp__head">
          <img loading="lazy" decoding="async" src="/logo/logo-icon.png" alt="" />
          <div>
            <div className="rp__org">Private Sector Federation · {r.department || "PSF"}</div>
            {editable ? <input className="rp__title-input" value={r.title} onChange={(e) => setR({ ...r, title: e.target.value })} aria-label="Report title" /> : <h1>{r.title}</h1>}
            <div className="rp__meta">{r.author}{r.position ? `, ${r.position}` : ""} · {fmtDate(r.period_start)} – {fmtDate(r.period_end)}</div>
          </div>
        </header>
        <div className="rp__stats">
          <div><b>{c.stats.entries}</b><span>activities</span></div>
          <div><b>{c.stats.done}</b><span>completed</span></div>
          <div><b>{c.stats.hours}</b><span>hours</span></div>
          {Object.entries(c.stats.by_type).slice(0, 3).map(([k, v]) => <div key={k}><b>{v}</b><span>{k.toLowerCase()}</span></div>)}
        </div>
        <section className="rp__sec">
          <h2>Summary</h2>
          {editable ? <textarea className="rp__note" value={c.summary || ""} onChange={(e) => setR({ ...r, content: { ...c, summary: e.target.value } })} placeholder="Two or three sentences on the period: main results, what is next." />
            : <p>{c.summary || <span className="ui-muted">No summary.</span>}</p>}
        </section>
        {c.sections.map((s) => (
          <section className="rp__sec" key={s.key}>
            <h2>{s.title} <small>{s.items.length}</small></h2>
            {s.items.length > 0 ? (
              <ol className="rp__items">
                {s.items.map((i) => (
                  <li key={i.entry_id}>
                    <div><b>{i.title}</b> <span className="ui-muted">· {fmtDate(i.date, { day: "numeric", month: "short" })} · {i.type}{i.hours ? ` · ${i.hours} h` : ""}</span></div>
                    {i.details && <p>{i.details}</p>}
                    {i.outcome && <p className="rp__outcome">→ {i.outcome}</p>}
                  </li>
                ))}
              </ol>
            ) : <p className="ui-muted">Nothing logged for this section.</p>}
            {editable ? <textarea className="rp__note" value={s.note || ""} onChange={(e) => setNote(s.key, e.target.value)} placeholder="Comment for this section (optional)" />
              : s.note && <p className="rp__comment">{s.note}</p>}
          </section>
        ))}
        <footer className="rp__foot">
          <span>Generated {fmtDateTime(c.generated_at)} from the PSF work log · template “{c.template}”</span>
          {r.submitted_at && <span>Submitted {fmtDateTime(r.submitted_at)}</span>}
          {r.status === "approved" && <span>Approved by {r.reviewer} on {fmtDateTime(r.reviewed_at)}</span>}
          {r.content_sha256 && <span className="ui-mono">SHA-256 {r.content_sha256}</span>}
          {r.signatures?.length > 0 && (
            <div className="rp__sigs">
              {r.signatures.map((g) => (
                <a key={g.signature_id} className="rp__sig" href={`${(process.env.NEXT_PUBLIC_PUBLIC_SITE_URL || "https://psf.org.rw").replace(/\/$/, "")}/verify/signature/${g.verify_token}`} target="_blank" rel="noreferrer">
                  <b>{g.purpose === "approved" ? "Approved" : g.purpose === "reviewed" ? "Reviewed" : "Prepared"} · digitally signed</b>
                  <span>{g.signer_name}{g.signer_title ? `, ${g.signer_title}` : ""}</span>
                  <small>{fmtDateTime(g.signed_at)} · verify ↗</small>
                </a>
              ))}
            </div>
          )}
        </footer>
      </article>

      {canReview && (
        <section className="ui-card rp-noprint">
          <div className="ui-card__head"><h2>Review</h2></div>
          <div className="ui-form">
            <label className="ui-field">Comment <small>required when returning</small><textarea value={review} onChange={(e) => setReview(e.target.value)} /></label>
            <div className="ui-toolbar">
              <button className="ui-btn" onClick={() => decide("approve")}><Icon name="check" /> Approve</button>
              <button className="ui-btn ui-btn--danger" onClick={() => decide("return")}>Return for changes</button>
            </div>
          </div>
        </section>
      )}
      {signing && (
        <Modal title={signing.kind === "submit" ? "Sign and submit" : "Sign and approve"} onClose={() => setSigning(null)}>
          <form className="ui-form" onSubmit={confirmSign}>
            <p className="ui-muted">Your signature covers this exact version of the report (SHA-256). Any later change shows on the verification page.</p>
            <label className="ui-field">Signing PIN<input type="password" autoFocus autoComplete="off" minLength={8} maxLength={64} required value={pin} onChange={(e) => setPin(e.target.value)} /></label>
            <div className="ui-toolbar"><button className="ui-btn"><Icon name="key" /> Sign</button><button type="button" className="ui-btn ui-btn--ghost" onClick={() => setSigning(null)}>Cancel</button></div>
          </form>
        </Modal>
      )}
      {share && <Modal title="Share report" onClose={() => setShare(false)}><ShareBox report={r} onDone={() => st.reload()} /></Modal>}
    </div>
  );
}
