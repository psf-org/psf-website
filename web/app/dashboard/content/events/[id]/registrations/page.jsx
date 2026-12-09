"use client";

// GUIDE-029: who registered through the event's PSF form; mark attendance; download for Excel.
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { fmtDateTime, useApi } from "@/lib/api";
import { useAuth } from "@/lib/auth/context";

const NEXT = { registered: "attended", attended: "cancelled", cancelled: "registered" };

export default function EventRegistrationsPage() {
  const { id } = useParams();
  const api = useApi();
  const { accessToken } = useAuth();
  const [d, setD] = useState(null);
  const [err, setErr] = useState(null);
  const [q, setQ] = useState("");
  const load = useCallback(() => api(`/api/v1/content/events/${id}/registrations`).then(setD).catch((e) => setErr(e.message)), [api, id]);
  useEffect(() => { load(); }, [load]);

  async function cycle(r) {
    try {
      await api(`/api/v1/content/events/${id}/registrations/${r.registration_id}`, { method: "PATCH", body: { status: NEXT[r.status] } });
      load();
    } catch (e) { setErr(e.message); }
  }
  async function csv() {
    try {
      const res = await fetch(`/api/v1/content/events/${id}/registrations.csv`, { headers: { Authorization: `Bearer ${accessToken}` }, credentials: "include" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const url = URL.createObjectURL(await res.blob());
      const a = Object.assign(document.createElement("a"), { href: url, download: `event-${id}-registrations.csv` });
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 5000);
    } catch (e) { setErr(e.message); }
  }

  const items = (d?.items || []).filter((r) => !q || `${r.full_name} ${r.phone} ${r.company} ${r.email || ""}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <div className="psf-page">
      <div className="psf-page__header">
        <h1 className="psf-page__title">Registrations</h1>
        <p className="psf-page__lead">
          <Link href={`/dashboard/content/events/${id}`}>← Back to the event</Link>
          {d && <> · {d.total} registered · {d.attended} attended</>}
        </p>
      </div>
      {err && <div className="psf-auth__alert psf-auth__alert--error">{err}</div>}
      <div style={{ display: "flex", gap: 12, marginBottom: 16, flexWrap: "wrap" }}>
        <input className="fabric-input" style={{ maxWidth: 320 }} placeholder="Search name, phone, company" value={q} onChange={(e) => setQ(e.target.value)} />
        <button type="button" className="fabric-button fabric-button--ghost" onClick={csv} disabled={!d?.total}>Download for Excel (CSV)</button>
      </div>
      {!d ? <p>Loading…</p> : items.length === 0 ? <p className="psf-page__note">No registrations yet.</p> : (
        <div style={{ overflowX: "auto" }}>
          <table className="psf-staff__table" style={{ width: "100%" }}>
            <thead><tr><th>When</th><th>Name</th><th>Phone</th><th>Company</th><th>E-mail</th><th>Address / extra</th><th>Status</th></tr></thead>
            <tbody>
              {items.map((r) => (
                <tr key={r.registration_id}>
                  <td className="psf-staff__mono">{fmtDateTime(r.created_at)}</td>
                  <td>{r.full_name}</td>
                  <td className="psf-staff__mono"><a href={`tel:${r.phone}`}>{r.phone}</a></td>
                  <td>{r.company}</td>
                  <td>{r.email || "–"}</td>
                  <td style={{ fontSize: 13 }}>{[r.address, ...Object.entries(r.extra || {}).map(([k, v]) => `${k}: ${v}`)].filter(Boolean).join(" · ") || "–"}</td>
                  <td><button type="button" className="fabric-button fabric-button--ghost" title="Click: registered → attended → cancelled" onClick={() => cycle(r)}>{r.status}</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
