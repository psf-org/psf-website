"use client";
// GUIDE-026U: backups for the super admin: weekly full sets (databases + uploads + logs), manual and nightly copies.
// Download any file; when more than 5 weekly sets exist, the old ones are deleted only after you confirm.
import { useCallback, useEffect, useState } from "react";
import { fmtBytes, fmtDateTime, useApi } from "@/lib/api";
import { useAuth } from "@/lib/auth/context";

const KIND = { weekly: "Weekly (full)", manual: "Manual", daily: "Nightly", monthly: "Monthly" };
const PART = { psf_accounts: "Accounts DB", psf_apex: "Website DB", uploads: "Uploads", logs: "Logs" };

export default function BackupsPanel() {
  const api = useApi();
  const { accessToken } = useAuth();
  const [d, setD] = useState(null);
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(null);
  const [msg, setMsg] = useState(null);
  const load = useCallback(() => api("/api/v1/admin/backups").then(setD).catch((e) => setErr(e.message)), [api]);
  useEffect(() => { load(); }, [load]);

  async function download(name) {
    setBusy(name);
    try {
      const r = await fetch(`/api/v1/admin/backups/download?name=${encodeURIComponent(name)}`, { headers: { Authorization: `Bearer ${accessToken}` }, credentials: "include" });
      if (!r.ok) throw new Error((await r.json().catch(() => ({}))).detail || `HTTP ${r.status}`);
      const url = URL.createObjectURL(await r.blob());
      const a = Object.assign(document.createElement("a"), { href: url, download: name.split("/").pop() });
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 5000);
    } catch (e) { setErr(e.message); } finally { setBusy(null); }
  }
  async function clean() {
    if (!confirm(`Delete ${d.excess.length} old weekly backup set(s) (${fmtBytes(d.excess_bytes)}) for good? The newest ${d.keep_weekly} stay.`)) return;
    setBusy("clean");
    try { const r = await api("/api/v1/admin/backups/cleanup", { method: "POST", body: { confirm: true } }); setMsg(`${r.deleted.length} files deleted.`); load(); }
    catch (e) { setErr(e.message); } finally { setBusy(null); }
  }

  if (err && !d) return <div className="ui-card"><p className="ui-muted">{err}</p></div>;
  if (!d) return <div className="ui-card"><p className="ui-muted">Loading backups…</p></div>;
  return (
    <section className="ui-card">
      <div className="ui-card__head"><div><h2>Backups</h2>
        <p>Every Sunday 03:00 a full backup (both databases, uploaded files, logs). Every night 02:30 the databases and uploads (last 7 nights kept). Weekly backups are never deleted without you: keep {d.keep_weekly}.</p></div></div>
      {d.excess.length > 0 && (
        <div className="ui-alert ui-alert--warn" style={{ display: "flex", gap: 12, alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", marginBottom: 12 }}>
          <span>{d.weekly_count} weekly backups (target {d.keep_weekly}). {d.excess.length} older set(s) can go: {fmtBytes(d.excess_bytes)}.</span>
          <button className="fabric-button" disabled={busy === "clean"} onClick={clean}>{busy === "clean" ? "Deleting…" : "Delete old weekly backups"}</button>
        </div>
      )}
      {msg && <p style={{ color: "var(--fabric-green-700, #0e5128)" }}>{msg}</p>}
      {err && <p style={{ color: "#b42318" }}>{err}</p>}
      {d.sets.length === 0 && <p className="ui-muted">No backup yet in {d.dir}.</p>}
      <div className="ui-list" style={{ display: "grid", gap: 8 }}>
        {d.sets.map((s) => (
          <div key={`${s.kind}-${s.stamp}`} style={{ border: "1px solid var(--border)", borderRadius: 10, padding: "10px 12px", opacity: d.excess.some((x) => x.stamp === s.stamp) && s.kind === "weekly" ? 0.6 : 1 }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
              <b>{KIND[s.kind] || s.kind} · {fmtDateTime(s.at)}</b><span className="ui-muted">{fmtBytes(s.bytes)}</span>
            </div>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 6 }}>
              {s.files.map((f) => (
                <button key={f.name} className="fabric-button fabric-button--ghost" style={{ fontSize: 12, padding: "3px 10px" }}
                  disabled={busy === f.name} onClick={() => download(f.name)} title={f.name}>
                  {busy === f.name ? "…" : "↓"} {PART[f.part] || f.part} ({fmtBytes(f.bytes)})
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
      <p className="ui-muted" style={{ marginTop: 10, fontSize: 12.5 }}>Downloads are recorded in the audit log. Keep downloaded copies encrypted: they hold personal data.</p>
    </section>
  );
}
