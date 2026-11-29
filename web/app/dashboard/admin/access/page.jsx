"use client";

import { useEffect, useMemo, useState } from "react";
import { fmtDateTime, useApi } from "@/lib/api";
import { Alert, Avatar, Loading, StaffSearch, useLoad } from "@/components/ui/kit";
import Icon from "@/components/ui/Icon";

const ACTION = {
  role_changed: ["Main role changed", "blue"], role_granted: ["Temporary role given", "green"], role_grant_revoked: ["Temporary role withdrawn", "red"],
  privilege_granted: ["Privilege given", "green"], privilege_denied: ["Privilege blocked", "orange"], privilege_grant_revoked: ["Privilege withdrawn", "red"],
  role_privilege_added: ["Role gained privilege", "green"], role_privilege_removed: ["Role lost privilege", "red"],
  menu_shown: ["Menu shown", "green"], menu_hidden: ["Menu hidden", "orange"],
};
const STATE = { active: "green", scheduled: "blue", expired: "", revoked: "red" };
const inDays = (d) => new Date(Date.now() + d * 864e5).toISOString().slice(0, 10);
const endOfDay = (d) => new Date(`${d}T23:59:00`).toISOString();

function useRoles() {
  const { data } = useLoad("/api/v1/lookups");
  return data?.roles || [];
}

function usePrivileges() {
  const { data } = useLoad("/api/v1/admin/privileges");
  return data || [];
}

function Person({ person, roles, privileges, onBack }) {
  const api = useApi();
  const st = useLoad(`/api/v1/admin/access/users/${person.user_id}`);
  const [msg, setMsg] = useState({ ok: "", err: "" });
  const [roleForm, setRoleForm] = useState({ role_code: "", expires: inDays(14), reason: "" });
  const [privForm, setPrivForm] = useState({ privilege_name: "", effect: "grant", scope: "all", expires: inDays(30), reason: "" });
  const [mainForm, setMainForm] = useState({ role_code: "", reason: "" });
  const roleName = (c) => roles.find((r) => r.code === c)?.label || c;

  const run = async (fn, ok) => {
    setMsg({ ok: "", err: "" });
    try {
      await fn();
      setMsg({ ok, err: "" });
      st.reload();
    } catch (e) {
      setMsg({ ok: "", err: e.message });
    }
  };
  const revoke = (kind, id) => {
    const reason = window.prompt("Why is this access being withdrawn?");
    if (!reason || reason.trim().length < 5) return;
    run(() => api(`/api/v1/admin/access/${kind}/${id}/revoke`, { method: "POST", body: { reason } }), "Access withdrawn.");
  };

  return (
    <Loading state={st}>
      {(d) => (
        <div className="ui-page">
          <div className="ui-card" style={{ display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap" }}>
            <button className="ui-btn ui-btn--ghost ui-btn--sm" onClick={onBack}>← All people</button>
            <Avatar src={person.profile_photo_path} name={d.full_name} size={44} />
            <div style={{ flex: 1 }}>
              <strong style={{ fontSize: 16 }}>{d.full_name}</strong>
              <div className="ui-muted">Main role: <b>{roleName(d.role_code)}</b> · {d.effective.length} privileges</div>
            </div>
          </div>
          <Alert kind="ok">{msg.ok}</Alert>
          <Alert>{msg.err}</Alert>

          <div className="ui-grid ui-grid--2">
            <section className="ui-card">
              <div className="ui-card__head"><div><h2>Give a temporary role</h2><p>For acting, cover or a project. It ends by itself.</p></div></div>
              <form className="ui-form" onSubmit={(e) => { e.preventDefault(); run(() => api(`/api/v1/admin/access/users/${d.user_id}/role-grants`, { method: "POST", body: { role_code: roleForm.role_code, expires_at: endOfDay(roleForm.expires), reason: roleForm.reason } }), "Temporary role given."); }}>
                <div className="ui-row">
                  <label className="ui-field">Role
                    <select required value={roleForm.role_code} onChange={(e) => setRoleForm({ ...roleForm, role_code: e.target.value })}>
                      <option value="">Choose…</option>
                      {roles.filter((r) => r.code !== d.role_code).map((r) => <option key={r.code} value={r.code}>{r.label} ({r.code})</option>)}
                    </select>
                  </label>
                  <label className="ui-field">Until<input type="date" required min={inDays(1)} max={inDays(365)} value={roleForm.expires} onChange={(e) => setRoleForm({ ...roleForm, expires: e.target.value })} /></label>
                </div>
                <label className="ui-field">Reason<input required minLength={5} placeholder="e.g. Acting Director of Finance while on leave" value={roleForm.reason} onChange={(e) => setRoleForm({ ...roleForm, reason: e.target.value })} /></label>
                <div><button className="ui-btn"><Icon name="key" /> Give role</button></div>
              </form>
            </section>

            <section className="ui-card">
              <div className="ui-card__head"><div><h2>Give or block one privilege</h2><p>One feature for one person, with or without an end date.</p></div></div>
              <form className="ui-form" onSubmit={(e) => { e.preventDefault(); run(() => api(`/api/v1/admin/access/users/${d.user_id}/privilege-grants`, { method: "POST", body: { privilege_name: privForm.privilege_name, effect: privForm.effect, scope: privForm.scope, expires_at: privForm.expires ? endOfDay(privForm.expires) : null, reason: privForm.reason } }), privForm.effect === "grant" ? "Privilege given." : "Privilege blocked."); }}>
                <div className="ui-row">
                  <label className="ui-field">Privilege
                    <select required value={privForm.privilege_name} onChange={(e) => setPrivForm({ ...privForm, privilege_name: e.target.value })}>
                      <option value="">Choose…</option>
                      {privileges.map((p) => <option key={p.privilege_name} value={p.privilege_name}>{p.privilege_name}</option>)}
                    </select>
                  </label>
                  <label className="ui-field">Action
                    <select value={privForm.effect} onChange={(e) => setPrivForm({ ...privForm, effect: e.target.value })}>
                      <option value="grant">Give</option><option value="revoke">Block</option>
                    </select>
                  </label>
                </div>
                <div className="ui-row">
                  <label className="ui-field">Scope
                    <select value={privForm.scope} onChange={(e) => setPrivForm({ ...privForm, scope: e.target.value })}>
                      <option value="all">Whole PSF</option><option value="department">Their department</option><option value="province">Their province</option><option value="own">Own records only</option>
                    </select>
                  </label>
                  <label className="ui-field">Until <small>(empty = until withdrawn)</small><input type="date" min={inDays(1)} max={inDays(365)} value={privForm.expires} onChange={(e) => setPrivForm({ ...privForm, expires: e.target.value })} /></label>
                </div>
                <label className="ui-field">Reason<input required minLength={5} value={privForm.reason} onChange={(e) => setPrivForm({ ...privForm, reason: e.target.value })} /></label>
                <div><button className="ui-btn"><Icon name="check" /> Save</button></div>
              </form>
            </section>
          </div>

          <section className="ui-card ui-card--flush">
            <div className="ui-card__head" style={{ padding: "16px 20px 0" }}><h2>Temporary roles and privileges</h2></div>
            <div className="ui-table-wrap">
              <table className="ui-table">
                <thead><tr><th>Access</th><th>State</th><th>From</th><th>Until</th><th>Reason</th><th>Given by</th><th /></tr></thead>
                <tbody>
                  {[...d.role_grants.map((g) => ({ ...g, kind: "role-grants", label: `Role: ${roleName(g.role_code)}` })),
                    ...d.privilege_grants.map((g) => ({ ...g, kind: "privilege-grants", label: `${g.effect === "revoke" ? "Blocked" : "Privilege"}: ${g.privilege_name}${g.scope !== "all" ? ` (${g.scope})` : ""}` }))]
                    .sort((a, b) => (a.created_at < b.created_at ? 1 : -1))
                    .map((g) => (
                      <tr key={`${g.kind}-${g.grant_id}`}>
                        <td><b>{g.label}</b></td>
                        <td><span className={`ui-badge ui-badge--${STATE[g.state]}`}>{g.state}</span></td>
                        <td>{fmtDateTime(g.starts_at)}</td>
                        <td>{g.expires_at ? fmtDateTime(g.expires_at) : "Until withdrawn"}</td>
                        <td>{g.reason}</td>
                        <td>{g.granted_by || "–"}</td>
                        <td>{(g.state === "active" || g.state === "scheduled") && <button className="ui-btn ui-btn--danger ui-btn--sm" onClick={() => revoke(g.kind, g.grant_id)}>Withdraw</button>}</td>
                      </tr>
                    ))}
                  {!d.role_grants.length && !d.privilege_grants.length && <tr><td colSpan={7} className="ui-empty">No temporary access yet.</td></tr>}
                </tbody>
              </table>
            </div>
          </section>

          <div className="ui-grid ui-grid--2">
            <section className="ui-card">
              <div className="ui-card__head"><div><h2>Effective privileges</h2><p>What this person can do right now, and why.</p></div></div>
              <div className="ui-list">
                {d.effective.map((p) => (
                  <div key={p} style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
                    <span className="ui-mono">{p}</span>
                    <span className="ui-chips">{(d.sources[p] || []).filter((s) => !s.startsWith("grant:revoke")).map((s) => <span key={s} className={`ui-badge ${s.startsWith("role:") ? "" : "ui-badge--orange"}`}>{s.replace("temporary_role:", "temp role ").replace("grant:grant:", "given ").replace("role:", "role ")}</span>)}</span>
                  </div>
                ))}
              </div>
            </section>
            <section className="ui-card">
              <div className="ui-card__head"><div><h2>Change main role</h2><p>Permanent. Recorded in history.</p></div></div>
              <form className="ui-form" onSubmit={(e) => { e.preventDefault(); run(() => api(`/api/v1/admin/access/users/${d.user_id}/primary-role`, { method: "PUT", body: mainForm }), "Main role changed."); }}>
                <label className="ui-field">New main role
                  <select required value={mainForm.role_code} onChange={(e) => setMainForm({ ...mainForm, role_code: e.target.value })}>
                    <option value="">Choose…</option>
                    {roles.filter((r) => r.code !== d.role_code).map((r) => <option key={r.code} value={r.code}>{r.label} ({r.code})</option>)}
                  </select>
                </label>
                <label className="ui-field">Reason<input required minLength={5} value={mainForm.reason} onChange={(e) => setMainForm({ ...mainForm, reason: e.target.value })} /></label>
                <div><button className="ui-btn ui-btn--ghost">Change main role</button></div>
              </form>
            </section>
          </div>
          <History userId={d.user_id} roles={roles} />
        </div>
      )}
    </Loading>
  );
}

function History({ userId, roleCode, roles }) {
  const qs = new URLSearchParams({ limit: "200", ...(userId ? { user_id: userId } : {}), ...(roleCode ? { role_code: roleCode } : {}) });
  const st = useLoad(`/api/v1/admin/access/history?${qs}`);
  const roleName = (c) => roles.find((r) => r.code === c)?.label || c;
  return (
    <section className="ui-card ui-card--flush">
      <div className="ui-card__head" style={{ padding: "16px 20px 0" }}><div><h2>Access history</h2><p>Every change is kept. Nothing here can be edited.</p></div></div>
      <Loading state={st}>
        {(d) => (
          <div className="ui-table-wrap">
            <table className="ui-table">
              <thead><tr><th>When</th><th>Change</th>{!userId && <th>Person / role</th>}<th>Detail</th><th>Reason</th><th>By</th></tr></thead>
              <tbody>
                {d.items.map((h) => {
                  const [label, tone] = ACTION[h.action] || [h.action, ""];
                  const detail = h.privilege_name || [h.old_value && roleName(h.old_value), h.new_value && (h.action.startsWith("menu") ? h.new_value : roleName(h.new_value))].filter(Boolean).join(" → ");
                  return (
                    <tr key={h.change_id}>
                      <td style={{ whiteSpace: "nowrap" }}>{fmtDateTime(h.created_at)}</td>
                      <td><span className={`ui-badge ui-badge--${tone}`}>{label}</span></td>
                      {!userId && <td>{h.user_name || (h.role_code && `Role ${roleName(h.role_code)}`) || "–"}</td>}
                      <td>{detail || "–"}{h.expires_at && <div className="ui-muted">until {fmtDateTime(h.expires_at)}</div>}</td>
                      <td>{h.reason || "–"}</td>
                      <td>{h.actor_name || "System"}</td>
                    </tr>
                  );
                })}
                {!d.items.length && <tr><td colSpan={6} className="ui-empty">No changes recorded yet.</td></tr>}
              </tbody>
            </table>
          </div>
        )}
      </Loading>
    </section>
  );
}

function RoleMenus({ roles }) {
  const api = useApi();
  const [role, setRole] = useState("R09");
  const [items, setItems] = useState([]);
  const [err, setErr] = useState("");
  useEffect(() => {
    setErr("");
    api(`/api/v1/admin/access/roles/${role}/menus`).then((d) => setItems(d.items)).catch((e) => setErr(e.message));
  }, [role]);
  const groups = useMemo(() => items.reduce((acc, i) => ({ ...acc, [i.group]: [...(acc[i.group] || []), i] }), {}), [items]);
  const flip = async (i) => {
    const visible = !i.visible;
    const reason = window.prompt(visible && !i.has_access ? `Showing "${i.label}" also gives this role the privilege ${i.requires[0]}. Reason:` : `Reason for ${visible ? "showing" : "hiding"} "${i.label}":`);
    if (!reason || reason.trim().length < 5) return;
    try {
      const d = await api(`/api/v1/admin/access/roles/${role}/menus`, { method: "PUT", body: { menu_key: i.key, visible, reason } });
      setItems(d.items);
    } catch (e) {
      setErr(e.message);
    }
  };
  return (
    <div className="ui-page">
      <div className="ui-toolbar">
        <label className="ui-field" style={{ minWidth: 260 }}>Role
          <select value={role} onChange={(e) => setRole(e.target.value)}>
            {roles.map((r) => <option key={r.code} value={r.code}>{r.label} ({r.code})</option>)}
          </select>
        </label>
        <p className="ui-muted" style={{ maxWidth: 520 }}>Hide a menu for everyone in this role, or add one. Adding a menu the role can't use yet also gives the role the privilege it needs.</p>
      </div>
      <Alert>{err}</Alert>
      <div className="ui-grid ui-grid--3">
        {Object.entries(groups).map(([g, list]) => (
          <section key={g} className="ui-card">
            <div className="ui-card__head"><h3 style={{ textTransform: "capitalize" }}>{g}</h3></div>
            <div className="ui-list">
              {list.map((i) => (
                <label key={i.key} className="ui-check" style={{ justifyContent: "space-between" }}>
                  <span>{i.label}{!i.has_access && <small className="ui-muted"> · needs {i.requires[0] || i.role_only}</small>}</span>
                  <input type="checkbox" checked={i.visible} disabled={Boolean(i.role_only && i.role_only !== role)} onChange={() => flip(i)} />
                </label>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}

export default function AccessPage() {
  const roles = useRoles();
  const privileges = usePrivileges();
  const [tab, setTab] = useState("people");
  const [person, setPerson] = useState(null);
  return (
    <div className="ui-page">
      <header className="ui-head">
        <div>
          <span className="ui-kicker">Security & system</span>
          <h1>Access control</h1>
          <p>Give someone a role or a single feature for a set time, block one privilege, choose which menus each role sees, and review every change.</p>
        </div>
      </header>
      <div className="ui-tabs" role="tablist">
        {[["people", "People"], ["menus", "Menus by role"], ["history", "History"]].map(([k, l]) => (
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>{l}</button>
        ))}
      </div>
      {tab === "people" && (person ? <Person key={person.user_id} person={person} roles={roles} privileges={privileges} onBack={() => setPerson(null)} /> : (
        <section className="ui-card" style={{ maxWidth: 640 }}>
          <div className="ui-card__head"><div><h2>Find a person</h2><p>Type at least two letters of a name or email.</p></div></div>
          <StaffSearch onPick={setPerson} />
        </section>
      ))}
      {tab === "menus" && <RoleMenus roles={roles} />}
      {tab === "history" && <History roles={roles} />}
    </div>
  );
}
