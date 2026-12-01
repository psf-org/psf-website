"use client";
// HR insights are HR-only. This panel lets HR give the CEO access for a few days and end it early.
// Each share is a dated temporary privilege (Access control history + audit log record who, when and why).
import { useState } from "react";
import { fmtDate, useApi } from "@/lib/api";
import { Alert, useLoad } from "@/components/ui/kit";

export default function CeoShare() {
  const api = useApi();
  const st = useLoad("/api/v1/people/hr/ceo-access");
  const [days, setDays] = useState(7);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);

  if (st.loading && !st.data) return null;
  if (st.error) return <Alert>{st.error}</Alert>;
  const { ceo = [], active = [] } = st.data || {};
  const ceoName = ceo.map((c) => c.full_name).join(", ");

  async function share() {
    setBusy(true); setMsg(null);
    try {
      const r = await api("/api/v1/people/hr/ceo-access", { method: "POST", body: { days: Number(days), reason: reason.trim() || "HR insights shared with the CEO" } });
      setMsg({ kind: "success", text: `Shared until ${fmtDate(r.until)}.` });
      setReason("");
      st.reload();
    } catch (e) { setMsg({ kind: "error", text: e.message }); }
    setBusy(false);
  }
  async function end(id) {
    setBusy(true); setMsg(null);
    try { await api(`/api/v1/people/hr/ceo-access/${id}`, { method: "DELETE" }); setMsg({ kind: "success", text: "Access ended." }); st.reload(); }
    catch (e) { setMsg({ kind: "error", text: e.message }); }
    setBusy(false);
  }

  return (
    <section className="ui-card" style={{ marginBottom: 16 }}>
      <div className="ui-card__head"><div>
        <h2>Who can see this page</h2>
        <p>HR only. {ceo.length ? <>You can give <b>{ceoName}</b> (CEO) access for a limited time; it ends by itself.</> : "No active account holds the CEO position yet."}</p>
      </div></div>
      {msg && <Alert kind={msg.kind}>{msg.text}</Alert>}
      {active.length > 0 ? (
        <div className="ui-list">
          {active.map((a) => (
            <div key={a.user_privilege_id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
              <span><b>{a.full_name}</b> can see HR insights until <b>{fmtDate(a.expires_at)}</b>{a.granted_by ? ` (shared by ${a.granted_by})` : ""}</span>
              <button type="button" className="ui-btn ui-btn--ghost" disabled={busy} onClick={() => end(a.user_privilege_id)}>End access now</button>
            </div>
          ))}
        </div>
      ) : ceo.length > 0 && (
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "end" }}>
          <label className="ui-field" style={{ minWidth: 140 }}>
            <span>For</span>
            <select value={days} onChange={(e) => setDays(e.target.value)}>
              {[1, 3, 7, 14, 30].map((d) => <option key={d} value={d}>{d} day{d > 1 ? "s" : ""}</option>)}
            </select>
          </label>
          <label className="ui-field" style={{ flex: 1, minWidth: 220 }}>
            <span>Reason (kept in the log)</span>
            <input value={reason} maxLength={300} placeholder="e.g. Board meeting on staffing" onChange={(e) => setReason(e.target.value)} />
          </label>
          <button type="button" className="ui-btn" disabled={busy} onClick={share}>Give CEO access</button>
        </div>
      )}
    </section>
  );
}
