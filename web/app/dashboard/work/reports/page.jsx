"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { fmtDate, useApi } from "@/lib/api";
import { Alert, Loading, useLoad } from "@/components/ui/kit";
import Icon from "@/components/ui/Icon";
import { PERIODS, REPORT_STATUS } from "../labels";

export default function MyReports() {
  const api = useApi();
  const router = useRouter();
  const st = useLoad("/api/v1/me/reports");
  const tpls = useLoad("/api/v1/work/templates");
  const today = new Date().toISOString().slice(0, 10);
  const [f, setF] = useState({ period_type: "monthly", anchor: today, template_id: "", own: false, start: "", end: "" });
  const HELP = {
    weekly: "Monday to Sunday of the week that contains this day.",
    monthly: "The calendar month that contains this day.",
    quarterly: "The calendar quarter (Jan–Mar, Apr–Jun, Jul–Sep, Oct–Dec) that contains this day.",
    yearly: "January to December of this day's year: an end-of-year summary of everything you logged.",
  };
  const MAX = { weekly: 14, monthly: 45, quarterly: 100, yearly: 372 };
  const templates = (tpls.data?.items || []).filter((t) => (t.period_types || Object.keys(PERIODS)).includes(f.period_type));
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const generate = async (replace = false) => {
    setBusy(true);
    setErr("");
    try {
      const body = { period_type: f.period_type, anchor: f.anchor, template_id: f.template_id ? Number(f.template_id) : null, replace };
      if (f.own) Object.assign(body, { start: f.start, end: f.end });
      const r = await api("/api/v1/me/reports", { method: "POST", body });
      router.push(`/dashboard/work/reports/${r.report_id}`);
    } catch (e) {
      if (e.status === 409 && e.body?.detail?.report_id) {
        if (window.confirm("A report for this period already exists. Rebuild it from your latest log? Your notes are kept.")) return generate(true);
        router.push(`/dashboard/work/reports/${e.body.detail.report_id}`);
      } else setErr(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="ui-page">
      <header className="ui-head">
        <div>
          <span className="ui-kicker">Work & reports</span>
          <h1>My reports</h1>
          <p>Pick a period and the report is filled from your work log using your department's template. Add a summary, then submit it to your supervisor.</p>
        </div>
        <div className="ui-head__actions"><Link className="ui-btn ui-btn--ghost" href="/dashboard/work">Open work log</Link></div>
      </header>
      <section className="ui-card">
        <div className="ui-card__head"><h2>New report</h2></div>
        <div className="ui-row" style={{ alignItems: "end" }}>
          <label className="ui-field">Period
            <select value={f.period_type} onChange={(e) => setF({ ...f, period_type: e.target.value, template_id: "" })}>{Object.entries(PERIODS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
          </label>
          {f.own ? (
            <>
              <label className="ui-field">From<input type="date" value={f.start} onChange={(e) => setF({ ...f, start: e.target.value })} /></label>
              <label className="ui-field">To<input type="date" min={f.start || undefined} value={f.end} onChange={(e) => setF({ ...f, end: e.target.value })} /></label>
            </>
          ) : (
            <label className="ui-field">Any day in the period<input type="date" value={f.anchor} onChange={(e) => setF({ ...f, anchor: e.target.value })} /></label>
          )}
          <label className="ui-field">Template
            <select value={f.template_id} onChange={(e) => setF({ ...f, template_id: e.target.value })}>
              <option value="">My department's template</option>
              {templates.map((t) => <option key={t.template_id} value={t.template_id}>{t.name}{t.department_code ? "" : " (all PSF)"}</option>)}
            </select>
          </label>
          <div><button className="ui-btn ui-btn--accent" disabled={busy || (f.own && !(f.start && f.end))} onClick={() => generate()}><Icon name="file" /> Build report</button></div>
        </div>
        <div className="ui-toolbar" style={{ marginTop: 10 }}>
          <label className="ui-check"><input type="checkbox" checked={f.own} onChange={(e) => setF({ ...f, own: e.target.checked })} />Choose my own dates</label>
          <span className="ui-muted">{f.own ? `Up to ${MAX[f.period_type]} days, for example a quarter that follows a project calendar.` : HELP[f.period_type]}</span>
        </div>
        <div style={{ marginTop: 12 }}><Alert>{err}</Alert></div>
      </section>
      <Loading state={st}>
        {(d) => (
          <section className="ui-card ui-card--flush">
            <div className="ui-table-wrap">
              <table className="ui-table">
                <thead><tr><th>Report</th><th>Period</th><th>Status</th><th>Updated</th></tr></thead>
                <tbody>
                  {d.items.map((r) => (
                    <tr key={r.report_id} style={{ cursor: "pointer" }} onClick={() => router.push(`/dashboard/work/reports/${r.report_id}`)}>
                      <td><Link href={`/dashboard/work/reports/${r.report_id}`}><b>{r.title}</b></Link></td>
                      <td>{fmtDate(r.period_start)} – {fmtDate(r.period_end)}</td>
                      <td><span className={`ui-badge ui-badge--${REPORT_STATUS[r.status][1]}`}>{REPORT_STATUS[r.status][0]}</span></td>
                      <td>{fmtDate(r.updated_at)}</td>
                    </tr>
                  ))}
                  {!d.items.length && <tr><td colSpan={4} className="ui-empty">No reports yet.</td></tr>}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </Loading>
    </div>
  );
}
