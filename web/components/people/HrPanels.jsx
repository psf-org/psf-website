"use client";

import { useEffect, useState } from "react";
import { useApi } from "@/lib/api";
import { Alert, StaffSearch, useLoad } from "@/components/ui/kit";
import Icon from "@/components/ui/Icon";

export const LEVELS = { certificate: "Certificate", a2: "A2 (Secondary)", a1: "A1 (Diploma)", bachelor: "Bachelor's (A0)", pg_diploma: "Postgraduate diploma", masters: "Master's", phd: "PhD", professional: "Professional (ACCA, CPA…)" };
const TYPES = { permanent: "Permanent", fixed_term: "Fixed term", probation: "Probation", intern: "Intern", consultant: "Consultant", volunteer: "Volunteer" };
const PROVINCES = ["Kigali", "Northern", "Southern", "Eastern", "Western"];

export function EducationPanel({ userId, self }) {
  const api = useApi();
  const st = useLoad(`/api/v1/people/${userId}/hr`);
  const [f, setF] = useState({ level: "bachelor", field_of_study: "", institution: "", start_year: "", end_year: "", status: "completed" });
  const [err, setErr] = useState("");
  const [editing, setEditing] = useState(null);   // GUIDE-031: education lines can be edited, not only deleted
  const base = self ? "/api/v1/people/me/education" : `/api/v1/people/${userId}/education`;
  const blank = { level: "bachelor", field_of_study: "", institution: "", start_year: "", end_year: "", status: "completed" };
  const add = async (e) => {
    e.preventDefault();
    setErr("");
    try {
      const body = { ...f, start_year: f.start_year ? Number(f.start_year) : null, end_year: f.end_year ? Number(f.end_year) : null };
      if (editing) await api(`${base}/${editing}`, { method: "PUT", body });
      else await api(base, { method: "POST", body });
      setF(editing ? blank : { ...f, field_of_study: "", institution: "", start_year: "", end_year: "" });
      setEditing(null);
      st.reload();
    } catch (x) {
      setErr(x.message);
    }
  };
  const edit = (e) => {
    setEditing(e.education_id);
    setF({ level: e.level, field_of_study: e.field_of_study || "", institution: e.institution || "", start_year: e.start_year || "",
      end_year: e.end_year || "", status: e.status || "completed" });
    setErr("");
  };
  const cancel = () => { setEditing(null); setF(blank); setErr(""); };
  const remove = async (id) => {
    await api(`${base}/${id}`, { method: "DELETE" });
    st.reload();
  };
  const list = st.data?.education || [];
  return (
    <section className="psf-profile__section">
      <h2 className="psf-profile__section-title">Education</h2>
      <p className="psf-page__note" style={{ marginBottom: 12 }}>Used for HR statistics and, later, your CV. Add your highest qualification first.</p>
      <div className="ui-list" style={{ marginBottom: 12 }}>
        {list.map((e) => (
          <div key={e.education_id} style={{ display: "flex", gap: 10, alignItems: "center" }}>
            <span className="ui-badge ui-badge--green">{LEVELS[e.level]}</span>
            <span style={{ flex: 1 }}><b>{e.field_of_study}</b>, {e.institution}<span className="ui-muted"> {e.start_year || ""}{e.end_year ? `–${e.end_year}` : ""}{e.status === "ongoing" ? " (ongoing)" : ""}</span></span>
            <button type="button" className="ui-btn ui-btn--ghost ui-btn--sm ui-btn--icon" onClick={() => edit(e)} aria-label="Edit" title="Edit"><Icon name="edit" /></button>
            <button type="button" className="ui-btn ui-btn--danger ui-btn--sm ui-btn--icon" onClick={() => remove(e.education_id)} aria-label="Remove" title="Remove"><Icon name="trash" /></button>
          </div>
        ))}
        {!list.length && !st.loading && <p className="ui-muted">No education added yet.</p>}
      </div>
      <form className="ui-form" onSubmit={add}>
        {editing && <p className="psf-page__note" style={{ margin: 0 }}>Editing the selected line. Save or cancel.</p>}
        <div className="ui-row">
          <label className="ui-field">Level<select value={f.level} onChange={(e) => setF({ ...f, level: e.target.value })}>{Object.entries(LEVELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
          <label className="ui-field">Field of study<input required minLength={2} value={f.field_of_study} onChange={(e) => setF({ ...f, field_of_study: e.target.value })} /></label>
          <label className="ui-field">Institution<input required minLength={2} value={f.institution} onChange={(e) => setF({ ...f, institution: e.target.value })} /></label>
        </div>
        <div className="ui-row">
          <label className="ui-field">From<input type="number" min={1950} max={2100} value={f.start_year} onChange={(e) => setF({ ...f, start_year: e.target.value })} /></label>
          <label className="ui-field">To<input type="number" min={1950} max={2100} value={f.end_year} onChange={(e) => setF({ ...f, end_year: e.target.value })} /></label>
          <label className="ui-field">Status<select value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })}><option value="completed">Completed</option><option value="ongoing">Ongoing</option></select></label>
        </div>
        <Alert>{err}</Alert>
        <div style={{ display: "flex", gap: 8 }}>
          {editing ? (
            <>
              <button className="ui-btn"><Icon name="check" /> Save changes</button>
              <button type="button" className="ui-btn ui-btn--ghost" onClick={cancel}>Cancel</button>
            </>
          ) : <button className="ui-btn ui-btn--ghost"><Icon name="plus" /> Add education</button>}
        </div>
      </form>
    </section>
  );
}

export function JoinDateOnce({ userId }) {
  const api = useApi();
  const st = useLoad(`/api/v1/people/${userId}/hr`);
  const [d, setD] = useState("");
  const [msg, setMsg] = useState({ ok: "", err: "" });
  if (!st.data) return null;
  if (st.data.join_date_self_set) {
    return <p className="psf-page__note">Joined PSF on <b>{st.data.join_date || "not set"}</b>. You already corrected this once; ask HR for further changes.</p>;
  }
  const save = async () => {
    if (!d || !window.confirm(`Set your join date to ${d}? You can do this only once.`)) return;
    try {
      await api("/api/v1/people/me/join-date", { method: "POST", body: { join_date: d } });
      setMsg({ ok: "Join date saved and your timeline updated.", err: "" });
      st.reload();
    } catch (e) {
      setMsg({ ok: "", err: e.message });
    }
  };
  return (
    <div className="ui-form" style={{ marginTop: 12 }}>
      <label className="ui-field">Date you joined PSF <small>Currently {st.data.join_date || "not set"}. You can correct it once.</small>
        <div style={{ display: "flex", gap: 8 }}><input type="date" max={new Date().toISOString().slice(0, 10)} value={d} onChange={(e) => setD(e.target.value)} /><button type="button" className="ui-btn ui-btn--ghost" onClick={save}>Save</button></div>
      </label>
      <Alert kind="ok">{msg.ok}</Alert>
      <Alert>{msg.err}</Alert>
    </div>
  );
}

export function HrRecordPanel({ userId }) {
  const api = useApi();
  const st = useLoad(`/api/v1/people/${userId}/hr`);
  const [f, setF] = useState(null);
  const [msg, setMsg] = useState({ ok: "", err: "" });
  useEffect(() => {
    if (st.data) setF({ employment_type: st.data.employment_type || "", contract_end_date: st.data.contract_end_date || "", work_location: st.data.work_location || "",
      work_province: st.data.work_province || "", work_district: st.data.work_district || "", reports_to_user_id: st.data.reports_to_user_id, reports_to_name: st.data.reports_to_name,
      join_date: st.data.join_date || "", show_in_senior_management: st.data.show_in_senior_management,
      public_staff_page: st.data.public_staff_page || "auto", hide_email_public: !!st.data.hide_email_public, allow_email_request: st.data.allow_email_request !== false });
  }, [st.data]);
  if (!f) return null;
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const save = async () => {
    setMsg({ ok: "", err: "" });
    const body = { employment_type: f.employment_type || null, contract_end_date: f.contract_end_date || null, work_location: f.work_location || null,
      work_province: f.work_province || null, work_district: f.work_district || null, reports_to_user_id: f.reports_to_user_id || null,
      join_date: f.join_date || null, show_in_senior_management: f.show_in_senior_management,
      public_staff_page: f.public_staff_page, hide_email_public: f.hide_email_public, allow_email_request: f.allow_email_request };
    try {
      await api(`/api/v1/people/${userId}/hr`, { method: "PUT", body });
      setMsg({ ok: "HR record saved.", err: "" });
    } catch (e) {
      setMsg({ ok: "", err: e.message });
    }
  };
  return (
    <section className="psf-profile__section">
      <h2 className="psf-profile__section-title">HR record <span className="ui-badge ui-mono" style={{ marginLeft: 8, textTransform: "none" }}>{st.data.staff_code}</span></h2>
      <div className="ui-form">
        <div className="ui-row">
          <label className="ui-field">Employment type<select value={f.employment_type} onChange={set("employment_type")}><option value="">Not set</option>{Object.entries(TYPES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
          <label className="ui-field">Contract ends<input type="date" value={f.contract_end_date} onChange={set("contract_end_date")} /></label>
          <label className="ui-field">Joined PSF <small>also updates the first timeline row</small><input type="date" max={new Date().toISOString().slice(0, 10)} value={f.join_date} onChange={set("join_date")} /></label>
        </div>
        <label className="ui-check"><input type="checkbox" checked={f.show_in_senior_management} onChange={(e) => setF({ ...f, show_in_senior_management: e.target.checked })} />Show on the Senior Management page</label>
        <fieldset className="hr-public">
          <legend>Public website</legend>
          <label className="ui-field">On the Staff members page
            <select value={f.public_staff_page} onChange={set("public_staff_page")}>
              <option value="auto">Automatic (shown only if Head of Clusters or Regional Manager)</option>
              <option value="show">Show</option>
              <option value="hide">Hide</option>
            </select>
          </label>
          <label className="ui-check"><input type="checkbox" checked={f.hide_email_public} onChange={(e) => setF({ ...f, hide_email_public: e.target.checked })} />Hide the office e-mail on the profile <small>(staff: shown when the visitor clicks. Board, CEO, DCEO: Secretariat e-mail. Directors, Senior Management: on request)</small></label>
          <label className="ui-check"><input type="checkbox" checked={f.allow_email_request} onChange={(e) => setF({ ...f, allow_email_request: e.target.checked })} />Visitors may ask for the e-mail (request goes to the Inbox)</label>
        </fieldset>
        <div className="ui-row">
          <label className="ui-field">Work location<input value={f.work_location} onChange={set("work_location")} placeholder="HQ Gikondo, Musanze office…" /></label>
          <label className="ui-field">Province<select value={f.work_province} onChange={set("work_province")}><option value="">Not set</option>{PROVINCES.map((p) => <option key={p}>{p}</option>)}</select></label>
          <label className="ui-field">District<input value={f.work_district} onChange={set("work_district")} /></label>
        </div>
        <div className="ui-field">Reports to
          {f.reports_to_user_id ? (
            <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
              <b>{f.reports_to_name}</b>
              <button type="button" className="ui-btn ui-btn--ghost ui-btn--sm" onClick={() => setF({ ...f, reports_to_user_id: null, reports_to_name: null })}>Change</button>
            </div>
          ) : <StaffSearch exclude={[Number(userId)]} onPick={(p) => setF({ ...f, reports_to_user_id: p.user_id, reports_to_name: p.full_name })} placeholder="Search the supervisor" />}
          <small>Reports and approvals go to this person.</small>
        </div>
        <Alert kind="ok">{msg.ok}</Alert>
        <Alert>{msg.err}</Alert>
        <div><button type="button" className="ui-btn" onClick={save}><Icon name="check" /> Save HR record</button></div>
      </div>
    </section>
  );
}

export function SigningKeyPanel() {
  const api = useApi();
  const st = useLoad("/api/v1/me/signing-key");
  const [pin, setPin] = useState({ a: "", b: "" });
  const [msg, setMsg] = useState({ ok: "", err: "" });
  const k = st.data;
  const create = async (e) => {
    e.preventDefault();
    setMsg({ ok: "", err: "" });
    if (pin.a !== pin.b) return setMsg({ ok: "", err: "The two PINs are different." });
    if (k?.exists && !window.confirm("Replace your signing key? Documents you already signed stay valid.")) return;
    try {
      await api("/api/v1/me/signing-key", { method: "POST", body: { pin: pin.a } });
      setPin({ a: "", b: "" });
      setMsg({ ok: "Signing key ready. You will enter this PIN each time you sign.", err: "" });
      st.reload();
    } catch (x) {
      setMsg({ ok: "", err: x.message });
    }
  };
  return (
    <section className="psf-profile__section">
      <h2 className="psf-profile__section-title">Digital signature</h2>
      <p className="psf-page__note" style={{ marginBottom: 12 }}>
        Sign reports and documents electronically. Your signing PIN is never stored; PSF cannot recover it. If you forget it, create a new key; earlier signatures stay valid.
      </p>
      {k?.exists && (
        <div className="ui-alert ui-alert--ok" style={{ marginBottom: 12 }}>
          Active key {k.algorithm} · fingerprint <span className="ui-mono">{k.fingerprint.slice(0, 16)}…</span>{k.locked ? " · locked for 15 minutes after wrong PINs" : ""}
        </div>
      )}
      <form className="ui-form" onSubmit={create}>
        <div className="ui-row">
          <label className="ui-field">{k?.exists ? "New signing PIN" : "Choose a signing PIN"} <small>8 to 64 characters, not your login password</small><input type="password" autoComplete="new-password" minLength={8} maxLength={64} required value={pin.a} onChange={(e) => setPin({ ...pin, a: e.target.value })} /></label>
          <label className="ui-field">Repeat the PIN<input type="password" autoComplete="new-password" minLength={8} maxLength={64} required value={pin.b} onChange={(e) => setPin({ ...pin, b: e.target.value })} /></label>
        </div>
        <Alert kind="ok">{msg.ok}</Alert>
        <Alert>{msg.err}</Alert>
        <div><button className="ui-btn ui-btn--ghost"><Icon name="key" /> {k?.exists ? "Replace signing key" : "Create signing key"}</button></div>
      </form>
    </section>
  );
}
