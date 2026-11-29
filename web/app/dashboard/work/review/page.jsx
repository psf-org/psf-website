"use client";

import { useState } from "react";
import Link from "next/link";
import { fmtDate, fmtDateTime } from "@/lib/api";
import { Loading, useLoad } from "@/components/ui/kit";
import { REPORT_STATUS } from "../labels";

export default function ReviewQueue() {
  const [status, setStatus] = useState("submitted");
  const st = useLoad(`/api/v1/work/review?status=${status}`);
  return (
    <div className="ui-page">
      <header className="ui-head">
        <div>
          <span className="ui-kicker">Work & reports</span>
          <h1>Team reports</h1>
          <p>Reports from people who report to you or work in your department. Open one to approve it or return it with a comment.</p>
        </div>
      </header>
      <div className="ui-chips">{Object.entries(REPORT_STATUS).filter(([k]) => k !== "draft").map(([k, [l]]) => <button key={k} className="ui-chip" aria-pressed={status === k} onClick={() => setStatus(k)}>{l}</button>)}</div>
      <Loading state={st}>
        {(d) => (
          <section className="ui-card ui-card--flush">
            <div className="ui-table-wrap">
              <table className="ui-table">
                <thead><tr><th>Report</th><th>By</th><th>Period</th><th>Activities</th><th>Submitted</th></tr></thead>
                <tbody>
                  {d.items.map((r) => (
                    <tr key={r.report_id}>
                      <td><Link href={`/dashboard/work/reports/${r.report_id}`}><b>{r.title}</b></Link></td>
                      <td>{r.author}<div className="ui-muted">{r.position}</div></td>
                      <td>{fmtDate(r.period_start)} – {fmtDate(r.period_end)}</td>
                      <td>{r.content.stats.entries}</td>
                      <td>{fmtDateTime(r.submitted_at)}</td>
                    </tr>
                  ))}
                  {!d.items.length && <tr><td colSpan={5} className="ui-empty">Nothing here.</td></tr>}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </Loading>
    </div>
  );
}
