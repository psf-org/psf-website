"use client";
// Application form of one trade mission (GUIDE-022): switch fields on/off, rename them, mark them required, reorder
// them, add your own (text, choice list, multiple choice, yes/no, date, number, link). Name and e-mail always stay.
import { useEffect, useState } from "react";

const TYPES = [["text", "Short text"], ["textarea", "Long text"], ["select", "One choice"], ["multiselect", "Several choices"],
  ["checkbox", "Yes / no"], ["tel", "Phone"], ["email", "E-mail"], ["url", "Link"], ["number", "Number"], ["date", "Date"]];
const LOCKED = new Set(["registrant_name", "registrant_email"]);

export default function FormEditor({ mission, call, onClose, onSaved }) {
  const [fields, setFields] = useState(null);
  const [isDefault, setIsDefault] = useState(true);
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState("builtin");          // builtin: our form · google: a Google Form (GUIDE-024)
  const [gUrl, setGUrl] = useState("");

  useEffect(() => {
    call(`/${mission.mission_id}/form`).then((d) => { setFields(d.fields); setIsDefault(d.is_default); setMode(d.mode || "builtin"); setGUrl(d.google_url || ""); }).catch((e) => setErr(e.message));
  }, [mission.mission_id, call]);

  const upd = (i, patch) => setFields((f) => f.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const move = (i, d) => setFields((f) => { const a = [...f]; const j = i + d; if (j < 0 || j >= a.length) return a; [a[i], a[j]] = [a[j], a[i]]; return a; });
  const add = () => setFields((f) => [...f, { key: `question_${f.length + 1}`, label: "New question", type: "text", required: false, enabled: true, builtin: false }]);

  async function save(reset = false) {
    setBusy(true); setErr(null);
    try {
      const body = { fields: reset ? [] : fields.map(({ builtin, ...f }) => ({ ...f, options: f.options })), mode, google_url: gUrl.trim() || null };
      const d = await call(`/${mission.mission_id}/form`, { method: "PUT", body: JSON.stringify(body) });
      setFields(d.fields); setIsDefault(d.is_default); setMode(d.mode); setGUrl(d.google_url || ""); onSaved?.(reset ? "Form reset to the standard one" : "Form saved");
    } catch (e) { setErr(e.message); }
    setBusy(false);
  }

  return (
    <div className="tm-modal">
      <div className="tm-modal__box tm-modal__box--wide">
        <div className="tm-regs__head">
          <h2 className="tm-modal__title">Application form: {mission.title_en}</h2>
          <button type="button" className="fabric-button fabric-button--ghost" onClick={onClose}>Close</button>
        </div>
        <p className="psf-page__lead">What visitors fill in on the mission page. {isDefault ? "This is the standard form; change anything and save." : "Custom form."} Answers already received keep their data.</p>
        {err && <div className="psf-auth__alert psf-auth__alert--error" role="alert">{err}</div>}
        <div className="tmf-mode" role="radiogroup" aria-label="Which form visitors use">
          <button type="button" role="radio" aria-checked={mode === "builtin"} className={mode === "builtin" ? "is-on" : ""} onClick={() => setMode("builtin")}>
            <b>PSF form</b><small>Questions below, answers here (charts, Excel, Word export)</small>
          </button>
          <button type="button" role="radio" aria-checked={mode === "google"} className={mode === "google" ? "is-on" : ""} onClick={() => setMode("google")}>
            <b>Google Form</b><small>Visitors fill your Google Form; answers stay in Google</small>
          </button>
        </div>
        {mode === "google" && (
          <label className="tmf-gurl">
            <span>Google Form link</span>
            <input className="fabric-input" type="url" value={gUrl} placeholder="https://docs.google.com/forms/d/e/…/viewform  or  https://forms.gle/…" onChange={(e) => setGUrl(e.target.value)} />
            <small>In Google Forms: Send → link icon → copy. The PSF questions below are kept for later, in case you switch back.</small>
          </label>
        )}
        {!fields ? <p className="psf-page__note">Loading…</p> : mode === "google" ? null : (
          <div className="tmf">
            {fields.map((f, i) => (
              <div key={`${f.key}-${i}`} className={`tmf__row${f.enabled ? "" : " is-off"}`}>
                <div className="tmf__order">
                  <button type="button" aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)}>▲</button>
                  <button type="button" aria-label="Move down" disabled={i === fields.length - 1} onClick={() => move(i, 1)}>▼</button>
                </div>
                <div className="tmf__main">
                  <input className="fabric-input" value={f.label} maxLength={120} onChange={(e) => upd(i, { label: e.target.value })} aria-label="Question" />
                  <div className="tmf__meta">
                    <select className="fabric-input" value={f.type} disabled={f.builtin} onChange={(e) => upd(i, { type: e.target.value, options: ["select", "multiselect"].includes(e.target.value) ? (f.options?.length ? f.options : ["Option 1", "Option 2"]) : undefined })}>
                      {TYPES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                    </select>
                    <label><input type="checkbox" checked={!!f.required} disabled={LOCKED.has(f.key)} onChange={(e) => upd(i, { required: e.target.checked })} /> Required</label>
                    <label><input type="checkbox" checked={f.enabled !== false} disabled={LOCKED.has(f.key)} onChange={(e) => upd(i, { enabled: e.target.checked })} /> Shown</label>
                    {!f.builtin && <button type="button" className="tmf__del" onClick={() => setFields((x) => x.filter((_, j) => j !== i))}>Remove</button>}
                    {f.builtin && <span className="tmf__tag">standard</span>}
                  </div>
                  {["select", "multiselect"].includes(f.type) && (
                    <textarea className="fabric-input" rows={3} value={(f.options || []).join("\n")} placeholder="One choice per line"
                      onChange={(e) => upd(i, { options: e.target.value.split("\n") })} aria-label="Choices" />
                  )}
                </div>
              </div>
            ))}
            <button type="button" className="fabric-button fabric-button--ghost" onClick={add}>+ Add a question</button>
          </div>
        )}
        <div className="tm-form__actions">
          {!isDefault && <button type="button" className="fabric-button fabric-button--ghost" disabled={busy} onClick={() => save(true)}>Use the standard form</button>}
          <button type="button" className="psf-auth__submit tm-save-btn" disabled={busy || !fields} onClick={() => save(false)}>{busy ? "Saving…" : "Save form"}</button>
        </div>
      </div>
    </div>
  );
}
