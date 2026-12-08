"use client";

import { useState } from "react";
import { fmtBytes, fmtDateTime, useApi } from "@/lib/api";
import { Alert, Loading, Meter, useLoad } from "@/components/ui/kit";
import Icon from "@/components/ui/Icon";
import BackupsPanel from "@/components/system/BackupsPanel";
import { useAuth } from "@/lib/auth/context";

const SEV = { info: "blue", low: "", medium: "orange", high: "red", critical: "red" };
const days = (s) => `${Math.floor(s / 86400)} d ${Math.floor((s % 86400) / 3600)} h`;

function Tile({ icon, label, value, hint, tone, children }) {
  return (
    <div className={`ui-stat ${tone ? `ui-stat--${tone}` : ""}`}>
      <span className="ui-stat__label" style={{ display: "flex", gap: 6, alignItems: "center" }}><Icon name={icon} size={14} /> {label}</span>
      <span className="ui-stat__value">{value}</span>
      {hint && <span className="ui-stat__hint">{hint}</span>}
      {children}
    </div>
  );
}

function Health() {
  const st = useLoad("/api/v1/admin/system/health");
  return (
    <Loading state={st}>
      {(h) => {
        const root = h.disks[0];
        const b = h.backups;
        const upd = h.os.security_updates ?? h.os.updates_pending;
        return (
          <div className="ui-page">
            <div className="ui-grid ui-grid--4">
              <Tile icon="server" label="CPU load" value={`${h.cpu.percent}%`} hint={`${h.cpu.load_1} on ${h.cpu.cores} cores`} tone={h.cpu.percent > 85 ? "bad" : ""}><Meter percent={h.cpu.percent} /></Tile>
              <Tile icon="server" label="Memory" value={`${h.memory.percent}%`} hint={`${fmtBytes(h.memory.used)} of ${fmtBytes(h.memory.total)}`} tone={h.memory.percent > 90 ? "bad" : ""}><Meter percent={h.memory.percent} /></Tile>
              <Tile icon="database" label="Disk" value={`${root.percent}%`} hint={`${fmtBytes(root.free)} free of ${fmtBytes(root.total)}`} tone={root.percent > 85 ? "bad" : root.percent > 70 ? "warn" : ""}><Meter percent={root.percent} /></Tile>
              <Tile icon="history" label="Last backup" value={b.age_hours == null ? "None" : `${b.age_hours} h ago`} hint={b.healthy ? "On schedule" : `Older than ${b.max_age_hours} h`} tone={b.healthy ? "good" : "bad"} />
            </div>
            {!b.healthy && <Alert kind="warn">No fresh backup in {b.dir}. Check that the nightly timer runs: <span className="ui-mono">systemctl status psf-backup.timer</span></Alert>}
            {h.certificates && !h.certificates.healthy && h.certificates.problems.map((m) => <Alert key={m} kind="warn">Certificate: {m}</Alert>)}
            {h.os.reboot_required && <Alert kind="warn">The server needs a restart to finish installing updates. Plan it outside working hours.</Alert>}
            <div className="ui-grid ui-grid--2">
              <section className="ui-card">
                <div className="ui-card__head"><h2>Server</h2><span className="ui-muted">checked {fmtDateTime(h.generated_at)}</span></div>
                <dl className="ui-list">
                  {[["Host", h.os.hostname], ["System", h.os.name], ["Kernel", h.os.kernel], ["Up for", days(h.os.uptime_seconds)],
                    ["Server IPs", h.server_ips.map((i) => i.ip).join(", ") || "–"], ["Your IP", h.your_ip || "–"],
                    ["Updates", upd == null ? "Not reported" : `${h.os.updates_pending ?? 0} waiting, ${h.os.security_updates ?? 0} security`],
                    ["Support", h.os.release_eol_hint || "–"], ["Python", h.os.python]].map(([k, v]) => (
                    <div key={k} style={{ display: "flex", justifyContent: "space-between", gap: 12 }}><dt className="ui-muted">{k}</dt><dd className="ui-mono" style={{ textAlign: "right" }}>{v}</dd></div>
                  ))}
                </dl>
              </section>
              <section className="ui-card">
                <div className="ui-card__head"><h2>Databases</h2><span className="ui-muted">PostgreSQL {h.postgres.version}</span></div>
                {h.postgres.databases.map((d) => (
                  <div key={d.name} style={{ marginBottom: 16 }}>
                    <div style={{ display: "flex", justifyContent: "space-between" }}><b className="ui-mono">{d.name}</b><span>{fmtBytes(d.bytes)} · {d.connections} connections</span></div>
                    <table className="ui-table" style={{ marginTop: 6 }}><tbody>
                      {d.top_tables.slice(0, 5).map((t) => <tr key={t.name}><td className="ui-mono">{t.name}</td><td>{t.rows.toLocaleString()} rows</td><td style={{ textAlign: "right" }}>{fmtBytes(t.bytes)}</td></tr>)}
                    </tbody></table>
                  </div>
                ))}
                <div style={{ display: "flex", justifyContent: "space-between" }}><span>Uploaded files</span><span>{h.uploads.files.toLocaleString()} files · {fmtBytes(h.uploads.bytes)}</span></div>
              </section>
              {h.certificates && (
                <section className="ui-card">
                  <div className="ui-card__head"><div><h2>Certificates (HTTPS)</h2><p>Mode: <b>{h.certificates.mode === "paid" ? "paid (AOS), free Let's Encrypt as backup" : "free (Let's Encrypt, renews itself)"}</b>{h.certificates.mode !== "paid" && h.certificates.golive ? " · paid certificate not installed yet: sudo psf ssl" : ""}</p></div></div>
                  <table className="ui-table"><tbody>
                    {h.certificates.items.map((c) => (
                      <tr key={c.name}><td className="ui-mono">{c.name}</td>
                        <td>{c.error ? <span className="ui-muted">no answer</span> : c.kind === "temporary" ? "temporary" : c.kind === "paid" ? "paid" : "free"}</td>
                        <td style={{ textAlign: "right" }} className={c.ok && c.days_left >= 21 ? "" : "ui-muted"}>{c.error ? "–" : `${c.days_left} days`}</td></tr>
                    ))}
                  </tbody></table>
                </section>
              )}
              <section className="ui-card">
                <div className="ui-card__head"><div><h2>Backups</h2><p>Nightly at 02:30 (7 kept) and a full backup every Sunday. Super admin: Backups tab.</p></div></div>
                <div className="ui-grid ui-grid--3" style={{ marginBottom: 12 }}>
                  <div><div className="ui-muted">Copies</div><b>{b.count}</b></div>
                  <div><div className="ui-muted">Total size</div><b>{fmtBytes(b.bytes)}</b></div>
                  <div><div className="ui-muted">Off-server copy</div><b className={b.offsite === "ok" ? "" : "ui-muted"}>{b.offsite || "–"}</b></div>
                </div>
                <div className="ui-list" style={{ maxHeight: 260, overflow: "auto" }}>
                  {b.recent.map((f) => <div key={f.name} style={{ display: "flex", justifyContent: "space-between", gap: 8 }}><span className="ui-mono">{f.name}</span><span className="ui-muted">{fmtBytes(f.bytes)} · {fmtDateTime(f.at)}</span></div>)}
                  {!b.recent.length && <p className="ui-muted">No backup files found in {b.dir}.</p>}
                </div>
              </section>
            </div>
          </div>
        );
      }}
    </Loading>
  );
}

function Security() {
  const api = useApi();
  const st = useLoad("/api/v1/admin/system/security");
  const [f, setF] = useState({ title: "", body: "", severity: "medium" });
  const [err, setErr] = useState("");
  const add = async (e) => {
    e.preventDefault();
    setErr("");
    try {
      await api("/api/v1/admin/system/security/notices", { method: "POST", body: f });
      setF({ title: "", body: "", severity: "medium" });
      st.reload();
    } catch (x) {
      setErr(x.message);
    }
  };
  const setStatus = async (n, status) => {
    await api(`/api/v1/admin/system/security/notices/${n.notice_id}`, { method: "PATCH", body: { status } });
    st.reload();
  };
  return (
    <Loading state={st}>
      {(s) => (
        <div className="ui-page">
          <div className="ui-grid ui-grid--4">
            <Tile icon="alert" label="Failed logins, 24 h" value={s.failed_logins_24h} tone={s.failed_logins_24h > 20 ? "bad" : ""} />
            <Tile icon="alert" label="Failed logins, 7 days" value={s.failed_logins_7d} />
            <Tile icon="key" label="Locked accounts" value={s.locked_accounts} tone={s.locked_accounts ? "warn" : ""} />
            <Tile icon="history" label="Access changes, 7 days" value={s.access_changes_7d} />
          </div>
          <div className="ui-grid ui-grid--2">
            <section className="ui-card">
              <div className="ui-card__head"><div><h2>Security notices</h2><p>Alerts, attacks and warnings for the team. Keep them open until handled.</p></div></div>
              <div className="ui-list">
                {s.notices.map((n) => (
                  <div key={n.notice_id}>
                    <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                      <span className={`ui-badge ui-badge--${SEV[n.severity]}`}>{n.severity}</span>
                      <b style={{ flex: 1 }}>{n.title}</b>
                      <select className="ui-input" style={{ width: "auto", minHeight: 30, padding: "2px 8px" }} value={n.status} onChange={(e) => setStatus(n, e.target.value)} aria-label="Notice status">
                        <option value="open">Open</option><option value="monitoring">Monitoring</option><option value="resolved">Resolved</option>
                      </select>
                    </div>
                    <p style={{ marginTop: 6, whiteSpace: "pre-wrap" }}>{n.body}</p>
                    <p className="ui-muted" style={{ fontSize: 12 }}>{fmtDateTime(n.created_at)}{n.resolved_at ? ` · resolved ${fmtDateTime(n.resolved_at)}` : ""}</p>
                  </div>
                ))}
                {!s.notices.length && <p className="ui-muted">No notices.</p>}
              </div>
            </section>
            <div className="ui-page">
              <section className="ui-card">
                <div className="ui-card__head"><h2>Post a notice</h2></div>
                <form className="ui-form" onSubmit={add}>
                  <label className="ui-field">Title<input required minLength={4} maxLength={200} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="e.g. Phishing emails pretending to be PSF finance" /></label>
                  <label className="ui-field">What happened and what to do<textarea required minLength={4} value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} /></label>
                  <label className="ui-field">Severity<select value={f.severity} onChange={(e) => setF({ ...f, severity: e.target.value })}>{Object.keys(SEV).map((k) => <option key={k} value={k}>{k}</option>)}</select></label>
                  <Alert>{err}</Alert>
                  <div><button className="ui-btn"><Icon name="alert" /> Post notice</button></div>
                </form>
              </section>
              <section className="ui-card">
                <div className="ui-card__head"><h2>Most failed sign-ins (7 days)</h2></div>
                <div className="ui-list">
                  {s.top_failed_ips.map((r) => <div key={r.ip} style={{ display: "flex", justifyContent: "space-between" }}><span className="ui-mono">{r.ip}</span><span>{r.count} · last {fmtDateTime(r.last)}</span></div>)}
                  {!s.top_failed_ips.length && <p className="ui-muted">No failed sign-ins.</p>}
                </div>
              </section>
            </div>
          </div>
        </div>
      )}
    </Loading>
  );
}

function Knowledge() {
  const st = useLoad("/api/v1/admin/system/knowledge");
  return (
    <Loading state={st}>
      {(k) => (
        <section className="ui-card">
          <div className="ui-card__head"><div><h2>PSF knowledge on our servers</h2><p>{k.policy} This is what ai.psf.org.rw will learn from later.</p></div></div>
          <div className="ui-table-wrap">
            <table className="ui-table">
              <thead><tr><th>Source</th><th>Database</th><th>Total</th><th>Recent / subset</th></tr></thead>
              <tbody>{k.items.map((i) => <tr key={i.source}><td>{i.source}</td><td className="ui-mono">{i.database}</td><td><b>{i.total.toLocaleString()}</b></td><td>{i.secondary.toLocaleString()}</td></tr>)}</tbody>
            </table>
          </div>
        </section>
      )}
    </Loading>
  );
}

export default function SystemPage() {
  const [tab, setTab] = useState("health");
  const { user } = useAuth();
  const isSuper = user?.role_code === "R01";   // GUIDE-026U: backups tab for the super admin
  return (
    <div className="ui-page">
      <header className="ui-head">
        <div>
          <span className="ui-kicker">Security & system</span>
          <h1>System & security</h1>
          <p>Server health, storage, databases, backups and security alerts in one place.</p>
        </div>
      </header>
      <div className="ui-tabs" role="tablist">
        {[["health", "Server & backups"], ["security", "Security"], ["knowledge", "Data for AI"], ...(isSuper ? [["backups", "Backups"]] : [])].map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>{l}</button>)}
      </div>
      {tab === "health" && <Health />}
      {tab === "security" && <Security />}
      {tab === "knowledge" && <Knowledge />}
      {tab === "backups" && isSuper && <BackupsPanel />}
    </div>
  );
}
