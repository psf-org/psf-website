"use client";

import { useEffect, useState } from "react";
import { useApi } from "@/lib/api";
import { useAuth } from "@/lib/auth/context";
import { Alert, Loading, useLoad } from "@/components/ui/kit";
import Icon from "@/components/ui/Icon";
import { PERIODS, STATUS, TYPES } from "../labels";

const NEW_SECTION = () => ({ key: `s${Math.random().toString(36).slice(2, 7)}`, title: "", statuses: [], types: [], hint: "" });

export default function Templates() {
  const api = useApi();
  const { user } = useAuth();
  const st = useLoad("/api/v1/work/templates?all_departments=true");
  const lk = useLoad("/api/v1/lookups");
  const [t, setT] = useState(null);
  const [msg, setMsg] = useState({ ok: "", err: "" });
  // Monitoring & Evaluation and admins (report_template_manage) edit every department's templates.
  const orgWide = ["R01", "R06", "R10"].includes(user.role_code) || (user.privileges || []).includes("report_template_manage");
  const ALL_PERIODS = Object.keys(PERIODS);
  useEffect(() => { if (!t && st.data?.items?.length) setT(st.data.items[0]); }, [st.data]);

  const toggle = (i, field, v) => setT({ ...t, sections: t.sections.map((s, j) => (j === i ? { ...s, [field]: s[field].includes(v) ? s[field].filter((x) => x !== v) : [...s[field], v] } : s)) });
  const setSec = (i, k, v) => setT({ ...t, sections: t.sections.map((s, j) => (j === i ? { ...s, [k]: v } : s)) });
  const move = (i, d) => { const s = [...t.sections]; [s[i], s[i + d]] = [s[i + d], s[i]]; setT({ ...t, sections: s }); };
  const save = async () => {
    setMsg({ ok: "", err: "" });
    const body = { department_code: t.department_code || null, name: t.name, intro: t.intro || "", is_active: t.is_active, sections: t.sections,
      period_types: t.period_types?.length ? t.period_types : ALL_PERIODS };
    try {
      const r = t.template_id ? await api(`/api/v1/work/templates/${t.template_id}`, { method: "PUT", body }) : await api("/api/v1/work/templates", { method: "POST", body });
      setT(r);
      setMsg({ ok: "Template saved.", err: "" });
      st.reload();
    } catch (e) {
      setMsg({ ok: "", err: e.message });
    }
  };

  return (
    <div className="ui-page">
      <header className="ui-head">
        <div>
          <span className="ui-kicker">Work & reports</span>
          <h1>Report templates</h1>
          <p>Each department can have its own report layout. A section collects log entries by status, by type, or both. Entries go to the first section that matches.</p>
        </div>
        <div className="ui-head__actions">
          <button className="ui-btn ui-btn--ghost" onClick={() => setT({ name: "New template", department_code: orgWide ? "" : user.department_code, intro: "", is_active: true, period_types: ALL_PERIODS, sections: [NEW_SECTION()] })}><Icon name="plus" /> New template</button>
        </div>
      </header>
      <Loading state={st}>
        {(d) => (
          <div className="ui-split" style={{ gridTemplateColumns: "280px minmax(0,1fr)" }}>
            <section className="ui-card">
              <div className="ui-list">
                {d.items.map((x) => (
                  <button key={x.template_id} className="ui-btn ui-btn--ghost" style={{ justifyContent: "flex-start", border: t?.template_id === x.template_id ? "1px solid var(--brand)" : undefined }} onClick={() => setT(x)}>
                    {x.name}<span className="ui-muted" style={{ marginLeft: "auto" }}>{x.department_code || "All"} · {(x.period_types || []).length === 4 ? "all periods" : (x.period_types || []).map((k) => PERIODS[k]).join(", ")}</span>
                  </button>
                ))}
              </div>
            </section>
            {t && (
              <section className="ui-card">
                <div className="ui-form">
                  <div className="ui-row">
                    <label className="ui-field">Name<input value={t.name ?? ""} onChange={(e) => setT({ ...t, name: e.target.value })} /></label>
                    <label className="ui-field">Department
                      <select value={t.department_code || ""} disabled={!orgWide} onChange={(e) => setT({ ...t, department_code: e.target.value })}>
                        <option value="">All PSF (default)</option>
                        {(lk.data?.departments || []).map((x) => <option key={x.code} value={x.code}>{x.name}</option>)}
                      </select>
                    </label>
                  </div>
                  <div>
                    <p className="ui-muted" style={{ margin: "0 0 6px" }}>Used for these reports</p>
                    <div className="ui-chips">
                      {Object.entries(PERIODS).map(([k, l]) => {
                        const on = (t.period_types || ALL_PERIODS).includes(k);
                        const next = on ? (t.period_types || ALL_PERIODS).filter((x) => x !== k) : [...(t.period_types || ALL_PERIODS), k];
                        return <button type="button" key={k} className="ui-chip" aria-pressed={on} disabled={on && next.length === 0} onClick={() => setT({ ...t, period_types: next })}>{l}</button>;
                      })}
                    </div>
                  </div>
                  <label className="ui-field">Introduction<textarea value={t.intro ?? ""} onChange={(e) => setT({ ...t, intro: e.target.value })} /></label>
                  {t.sections.map((s, i) => (
                    <div key={s.key} className="ui-card" style={{ background: "var(--surface-2)" }}>
                      <div className="ui-row">
                        <label className="ui-field">Section title<input value={s.title ?? ""} onChange={(e) => setSec(i, "title", e.target.value)} /></label>
                        <label className="ui-field">Hint for staff<input value={s.hint ?? ""} onChange={(e) => setSec(i, "hint", e.target.value)} /></label>
                      </div>
                      <p className="ui-muted" style={{ margin: "10px 0 6px" }}>Collect entries with status</p>
                      <div className="ui-chips">{Object.entries(STATUS).map(([k, [l]]) => <button type="button" key={k} className="ui-chip" aria-pressed={s.statuses.includes(k)} onClick={() => toggle(i, "statuses", k)}>{l}</button>)}</div>
                      <p className="ui-muted" style={{ margin: "10px 0 6px" }}>and of type</p>
                      <div className="ui-chips">{Object.entries(TYPES).map(([k, l]) => <button type="button" key={k} className="ui-chip" aria-pressed={s.types.includes(k)} onClick={() => toggle(i, "types", k)}>{l}</button>)}</div>
                      <div className="ui-toolbar" style={{ marginTop: 10 }}>
                        <button type="button" className="ui-btn ui-btn--ghost ui-btn--sm" disabled={i === 0} onClick={() => move(i, -1)}>↑</button>
                        <button type="button" className="ui-btn ui-btn--ghost ui-btn--sm" disabled={i === t.sections.length - 1} onClick={() => move(i, 1)}>↓</button>
                        <button type="button" className="ui-btn ui-btn--danger ui-btn--sm" disabled={t.sections.length === 1} onClick={() => setT({ ...t, sections: t.sections.filter((_, j) => j !== i) })}>Remove</button>
                      </div>
                    </div>
                  ))}
                  <div className="ui-toolbar">
                    <button type="button" className="ui-btn ui-btn--ghost" onClick={() => setT({ ...t, sections: [...t.sections, NEW_SECTION()] })}><Icon name="plus" /> Add section</button>
                    <label className="ui-check"><input type="checkbox" checked={t.is_active} onChange={(e) => setT({ ...t, is_active: e.target.checked })} />Active</label>
                  </div>
                  <Alert kind="ok">{msg.ok}</Alert>
                  <Alert>{msg.err}</Alert>
                  <div><button className="ui-btn" onClick={save}><Icon name="check" /> Save template</button></div>
                </div>
              </section>
            )}
          </div>
        )}
      </Loading>
    </div>
  );
}
