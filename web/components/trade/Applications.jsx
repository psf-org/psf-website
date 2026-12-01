"use client";
// Applications for one trade mission (GUIDE-022): simple charts of the answers, the list with every answer, status
// per person, and exports: Excel / Google Sheets (CSV) and Word.
import { useEffect, useState } from "react";
import { Bars } from "@/components/ui/kit";

const REG_STATUSES = ["interested", "confirmed", "waitlisted", "cancelled"];

export default function Applications({ mission, call, token, onClose, onChanged }) {
  const [rows, setRows] = useState(null);
  const [sum, setSum] = useState(null);
  const [fields, setFields] = useState([]);
  const [err, setErr] = useState(null);
  const base = `/${mission.mission_id}`;

  const load = () => Promise.all([call(`${base}/registrations`), call(`${base}/registrations/summary`), call(`${base}/form`)])
    .then(([r, s, f]) => { setRows(r); setSum(s); setFields(f.fields.filter((x) => x.enabled && !x.builtin)); })
    .catch((e) => setErr(e.message));
  useEffect(() => { load(); }, [mission.mission_id]); // eslint-disable-line react-hooks/exhaustive-deps

  async function setStatus(r, status) {
    try { await call(`${base}/registrations/${r.registration_id}`, { method: "PATCH", body: JSON.stringify({ status }) }); load(); onChanged?.(); }
    catch (e) { setErr(e.message); }
  }
  async function exportAs(format) {
    const res = await fetch(`/api/v1/content/trade-missions${base}/registrations/export?format=${format}`, { credentials: "include", headers: { Authorization: `Bearer ${token}` } });
    if (!res.ok) { setErr(`Export failed (${res.status})`); return; }
    const url = URL.createObjectURL(await res.blob());
    const a = Object.assign(document.createElement("a"), { href: url, download: `${mission.mission_code || mission.slug}-applications.${format === "doc" ? "doc" : "csv"}` });
    a.click(); URL.revokeObjectURL(url);
  }
  const show = (v) => (Array.isArray(v) ? v.join(", ") : v === true ? "Yes" : v === false ? "No" : v || "");

  return (
    <div className="tm-modal">
      <div className="tm-modal__box tm-modal__box--wide">
        <div className="tm-regs__head">
          <h2 className="tm-modal__title">Applications: {mission.title_en}</h2>
          <div className="tm-actions">
            <button type="button" className="fabric-button fabric-button--ghost" disabled={!rows?.length} onClick={() => exportAs("csv")}>Excel / Google Sheets</button>
            <button type="button" className="fabric-button fabric-button--ghost" disabled={!rows?.length} onClick={() => exportAs("doc")}>Word</button>
            <button type="button" className="fabric-button fabric-button--ghost" onClick={onClose}>Close</button>
          </div>
        </div>
        {err && <div className="psf-auth__alert psf-auth__alert--error" role="alert">{err}</div>}
        {sum && sum.total > 0 && (
          <div className="tma__charts">
            <div className="tma__kpi"><b>{sum.total}</b><span>applications</span>
              <small>{Object.entries(sum.by_status).map(([k, v]) => `${v} ${k}`).join(" · ")}</small></div>
            <div className="tma__chart"><h4>Received per day</h4><Bars data={sum.by_day.map((d) => ({ label: d.label.slice(5), value: d.value }))} /></div>
            {sum.charts.filter((c) => c.data.length).map((c) => (
              <div key={c.key} className="tma__chart"><h4>{c.label}</h4><Bars data={c.data} /></div>
            ))}
          </div>
        )}
        <div className="psf-staff__table-wrap">
          <table className="psf-staff__table">
            <thead><tr><th>Name</th><th>Contact</th><th>Business</th>{fields.map((f) => <th key={f.key}>{f.label}</th>)}<th>Received</th><th>Status</th></tr></thead>
            <tbody>
              {(rows || []).map((r) => (
                <tr key={r.registration_id}>
                  <td><strong>{r.registrant_name}</strong>{r.is_psf_member && <div className="psf-page__note">PSF member</div>}</td>
                  <td><a href={`mailto:${r.registrant_email}`}>{r.registrant_email}</a><div className="psf-page__note">{r.registrant_phone}</div></td>
                  <td>{r.company_name}<div className="psf-page__note">{[r.job_title, r.industry].filter(Boolean).join(" · ")}</div></td>
                  {fields.map((f) => <td key={f.key} className="psf-page__note">{show(r.answers?.[f.key])}</td>)}
                  <td className="psf-page__note">{new Date(r.created_at).toLocaleString("en-GB", { timeZone: "Africa/Kigali" })}<div>{r.source === "private_link" ? "Private link" : "Website"}</div></td>
                  <td><select className="fabric-input" value={r.status} onChange={(e) => setStatus(r, e.target.value)}>{REG_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}</select></td>
                </tr>
              ))}
              {rows && rows.length === 0 && <tr><td colSpan={6 + fields.length} className="tm-empty">No applications yet. Share the mission link.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
