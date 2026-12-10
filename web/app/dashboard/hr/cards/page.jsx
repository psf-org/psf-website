"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { fmtDate, useApi } from "@/lib/api";
import { Alert, Avatar, Loading, useLoad } from "@/components/ui/kit";
import { CardBack, CardFront } from "@/components/people/IdCard";
import Icon from "@/components/ui/Icon";

const BLANK = { accent: "#1a7a3f", band: "#0e5128", highlight: "#ee7f24", photo_shape: "rounded", photo_size: 46, show_department: true,
  show_staff_code: true, show_qr: true, show_blood_type: false, show_emergency: true, validity_years: 3,
  back_title: "Employee identification", signature_path: null, signatory_name: "", signatory_title: "Chief Executive Officer",
  back_note: "This card is the property of PSF Rwanda and must be shown on request. If found, please return it to PSF, KK 34 Ave, Gikondo, Kigali, or call +250 788 123 300." };

function StaffTab() {
  const api = useApi();
  const router = useRouter();
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  const st = useLoad(`/api/v1/hr/cards${query ? `?q=${encodeURIComponent(query)}` : ""}`);
  const tpls = useLoad("/api/v1/hr/cards/templates");
  const [sel, setSel] = useState(new Set());
  const [tpl, setTpl] = useState("");
  const [msg, setMsg] = useState({ ok: "", err: "" });
  useEffect(() => {
    const t = setTimeout(() => setQuery(q.trim()), 300);
    return () => clearTimeout(t);
  }, [q]);
  const toggle = (id) => setSel((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });

  const issue = async () => {
    setMsg({ ok: "", err: "" });
    try {
      const r = await api("/api/v1/hr/cards/issue", { method: "POST", body: { user_ids: [...sel], template_id: tpl ? Number(tpl) : null } });
      setSel(new Set());
      router.push(`/dashboard/hr/cards/print?ids=${r.card_ids.join(",")}`);
    } catch (e) {
      setMsg({ ok: "", err: e.message });
    }
  };
  const revoke = async (row) => {
    const notes = window.prompt(`Why is ${row.full_name}'s card being cancelled? (lost, left PSF…)`);
    if (!notes || notes.trim().length < 3) return;
    try {
      await api(`/api/v1/hr/cards/${row.card_id}/revoke`, { method: "POST", body: { status: /lost/i.test(notes) ? "lost" : "revoked", notes } });
      setMsg({ ok: "Card cancelled. Its QR code now shows as not valid.", err: "" });
      st.reload();
    } catch (e) {
      setMsg({ ok: "", err: e.message });
    }
  };

  return (
    <div className="ui-page">
      <div className="ui-toolbar">
        <input className="ui-input" placeholder="Search by name or staff ID" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className="ui-input" style={{ flex: "0 1 220px" }} value={tpl} onChange={(e) => setTpl(e.target.value)} aria-label="Card design">
          <option value="">Default design</option>
          {(tpls.data?.items || []).map((t) => <option key={t.template_id} value={t.template_id}>{t.name}</option>)}
        </select>
        <button className="ui-btn" disabled={!sel.size} onClick={issue}><Icon name="card" /> Issue {sel.size || ""} card{sel.size === 1 ? "" : "s"}</button>
      </div>
      <Alert kind="ok">{msg.ok}</Alert>
      <Alert>{msg.err}</Alert>
      <Loading state={st}>
        {(d) => (
          <section className="ui-card ui-card--flush">
            <div className="ui-table-wrap">
              <table className="ui-table">
                <thead><tr><th style={{ width: 36 }}><input type="checkbox" aria-label="Select all" checked={sel.size === d.items.length && d.items.length > 0} onChange={(e) => setSel(e.target.checked ? new Set(d.items.map((i) => i.user_id)) : new Set())} /></th><th>Staff</th><th>Staff ID</th><th>Card</th><th>Valid until</th><th /></tr></thead>
                <tbody>
                  {d.items.map((r) => (
                    <tr key={r.user_id}>
                      <td><input type="checkbox" aria-label={`Select ${r.full_name}`} checked={sel.has(r.user_id)} onChange={() => toggle(r.user_id)} /></td>
                      <td><span className="ui-table__person"><Avatar src={r.photo} name={r.full_name} size={32} /><span>{r.full_name}<small>{r.position || "No position"}{r.department ? ` · ${r.department}` : ""}</small></span></span></td>
                      <td className="ui-mono">{r.staff_code}</td>
                      <td>{r.card_number ? <span className={`ui-badge ${r.expired ? "ui-badge--red" : "ui-badge--green"}`}>{r.expired ? "Expired" : r.card_number}</span> : <span className="ui-badge">No card</span>}{!r.photo && <span className="ui-badge ui-badge--orange" style={{ marginLeft: 6 }}>No photo</span>}</td>
                      <td>{fmtDate(r.expires_on)}</td>
                      <td style={{ whiteSpace: "nowrap" }}>
                        {r.card_id && <button className="ui-btn ui-btn--ghost ui-btn--sm" onClick={() => router.push(`/dashboard/hr/cards/print?ids=${r.card_id}`)}><Icon name="printer" /> Print</button>}{" "}
                        {r.card_id && <button className="ui-btn ui-btn--danger ui-btn--sm" onClick={() => revoke(r)}>Cancel</button>}
                      </td>
                    </tr>
                  ))}
                  {!d.items.length && <tr><td colSpan={6} className="ui-empty">No active staff match.</td></tr>}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </Loading>
    </div>
  );
}

function DesignTab() {
  const api = useApi();
  const st = useLoad("/api/v1/hr/cards/templates");
  const sample = useLoad("/api/v1/hr/cards");
  const [edit, setEdit] = useState(null);
  const [msg, setMsg] = useState({ ok: "", err: "" });
  useEffect(() => {
    if (!edit && st.data?.items?.length) setEdit({ ...st.data.items[0], layout: { ...BLANK, ...st.data.items[0].layout } });
  }, [st.data]);
  const person = useMemo(() => {
    const p = sample.data?.items?.find((i) => i.photo) || sample.data?.items?.[0];
    return { full_name: p?.full_name || "Aline Uwase", position: p?.position || "Membership Officer", department: p?.department || "Operations",
      photo: p?.photo, staff_code: p?.staff_code || "PSF-7K2M9Q", card_number: `${p?.staff_code || "PSF-7K2M9Q"}-01`,
      issued_on: new Date().toISOString().slice(0, 10), expires_on: new Date(Date.now() + 3 * 365 * 864e5).toISOString().slice(0, 10),
      verify_url: "https://psf.org.rw/verify/sample", blood_type: "O+", emergency_contact_name: "Next of kin", emergency_contact_phone: "+250788000000" };
  }, [sample.data]);
  if (!edit) return <Loading state={st}>{() => <div className="ui-card ui-empty">No template yet.</div>}</Loading>;
  const L = edit.layout;
  const set = (k, v) => setEdit({ ...edit, layout: { ...L, [k]: v } });
  const save = async () => {
    setMsg({ ok: "", err: "" });
    try {
      const body = { name: edit.name, layout: L, is_default: edit.is_default };
      const r = edit.template_id ? await api(`/api/v1/hr/cards/templates/${edit.template_id}`, { method: "PUT", body })
        : await api("/api/v1/hr/cards/templates", { method: "POST", body });
      setEdit({ ...r, layout: { ...BLANK, ...r.layout } });
      setMsg({ ok: "Design saved. New cards use it; printed cards keep the design they were issued with until reprinted.", err: "" });
      st.reload();
    } catch (e) {
      setMsg({ ok: "", err: e.message });
    }
  };
  return (
    <div className="ui-split">
      <div className="ui-page">
        <div className="idc-preview"><div className="idc-scale"><CardFront c={person} layout={L} /></div><div className="idc-scale"><CardBack c={person} layout={L} /></div></div>
        <p className="ui-muted">Actual size is 54 × 86 mm (ID-1, like a bank card). Preview is enlarged.</p>
      </div>
      <section className="ui-card ui-sticky">
        <div className="ui-card__head">
          <h2>Card design</h2>
          <select className="ui-input" style={{ width: "auto" }} value={edit.template_id || ""} onChange={(e) => {
            const t = st.data.items.find((x) => String(x.template_id) === e.target.value);
            setEdit(t ? { ...t, layout: { ...BLANK, ...t.layout } } : { name: "New design", is_default: false, layout: { ...BLANK } });
          }} aria-label="Choose design">
            {st.data.items.map((t) => <option key={t.template_id} value={t.template_id}>{t.name}{t.is_default ? " (default)" : ""}</option>)}
            <option value="">+ New design</option>
          </select>
        </div>
        <div className="ui-form">
          <label className="ui-field">Name<input value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></label>
          <div className="ui-row">
            {[["band", "Top band"], ["accent", "Accent"], ["highlight", "Stripe"]].map(([k, l]) => (
              <label key={k} className="ui-field">{l}<span className="ui-color"><input type="color" value={L[k]} onChange={(e) => set(k, e.target.value)} /><span className="ui-mono">{L[k]}</span></span></label>
            ))}
          </div>
          <div className="ui-row">
            <label className="ui-field">Photo shape
              <select value={L.photo_shape} onChange={(e) => set("photo_shape", e.target.value)}><option value="rounded">Rounded</option><option value="circle">Circle</option><option value="square">Square</option></select>
            </label>
            <label className="ui-field">Photo size ({L.photo_size})<input type="range" min={30} max={60} value={L.photo_size} onChange={(e) => set("photo_size", Number(e.target.value))} /></label>
          </div>
          <div className="ui-row">
            <label className="ui-field">Valid for
              <select value={L.validity_years} onChange={(e) => set("validity_years", Number(e.target.value))}>{[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n} year{n > 1 ? "s" : ""}</option>)}</select>
            </label>
          </div>
          {[["show_department", "Department on front"], ["show_staff_code", "Staff ID on front"], ["show_qr", "Verification QR code"], ["show_emergency", "Emergency contact on back"], ["show_blood_type", "Blood type on back"]].map(([k, l]) => (
            <label key={k} className="ui-check"><input type="checkbox" checked={L[k]} onChange={(e) => set(k, e.target.checked)} />{l}</label>
          ))}
          <label className="ui-field">Title on the back<input maxLength={40} value={L.back_title || ""} onChange={(e) => set("back_title", e.target.value)} /></label>
          <label className="ui-field">Note on the back <span className="ui-muted">({(L.back_note || "").length}/300; about 200 fits best)</span>
            <textarea maxLength={300} value={L.back_note} onChange={(e) => set("back_note", e.target.value)} /></label>
          <fieldset className="idc-signbox">
            <legend>Authorised signature</legend>
            <div className="idc-signbox__row">
              <span className="idc-signbox__preview">{L.signature_path ? <img loading="lazy" decoding="async" src={L.signature_path} alt="Signature" /> : <em>No signature yet</em>}</span>
              <label className="ui-btn ui-btn--ghost">
                <Icon name="upload" /> {L.signature_path ? "Replace" : "Upload"} signature
                <input type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={async (e) => {
                  const f = e.target.files?.[0]; e.target.value = "";
                  if (!f) return;
                  setMsg({ ok: "", err: "" });
                  try {
                    const fd = new FormData(); fd.append("file", f);
                    const r = await api("/api/v1/hr/cards/templates/signature", { method: "POST", form: fd });
                    set("signature_path", r.signature_path);
                    setMsg({ ok: "Signature ready: Save design to use it on the cards.", err: "" });
                  } catch (err) { setMsg({ ok: "", err: err.message }); }
                }} />
              </label>
              {L.signature_path && <button type="button" className="ui-btn ui-btn--ghost" onClick={() => set("signature_path", null)}>Remove</button>}
            </div>
            <p className="ui-muted">Sign in black ink on white paper, take a sharp photo or scan, and upload it: the white paper is removed automatically.</p>
            <div className="ui-row">
              <label className="ui-field">Signed by<input maxLength={80} placeholder="e.g. Full name of the CEO" value={L.signatory_name || ""} onChange={(e) => set("signatory_name", e.target.value)} /></label>
              <label className="ui-field">Title<input maxLength={80} value={L.signatory_title || ""} onChange={(e) => set("signatory_title", e.target.value)} /></label>
            </div>
          </fieldset>
          <label className="ui-check"><input type="checkbox" checked={edit.is_default} onChange={(e) => setEdit({ ...edit, is_default: e.target.checked })} />Use as default design</label>
          <Alert kind="ok">{msg.ok}</Alert>
          <Alert>{msg.err}</Alert>
          <div><button className="ui-btn" onClick={save}><Icon name="check" /> Save design</button></div>
        </div>
      </section>
    </div>
  );
}

export default function CardsPage() {
  const [tab, setTab] = useState("staff");
  return (
    <div className="ui-page">
      <header className="ui-head">
        <div>
          <span className="ui-kicker">People & HR</span>
          <h1>Employment cards</h1>
          <p>Issue print-ready ID cards. Each card has a QR code anyone can scan to check it is real and still valid.</p>
        </div>
      </header>
      <div className="ui-tabs" role="tablist">
        <button role="tab" aria-selected={tab === "staff"} onClick={() => setTab("staff")}>Staff and cards</button>
        <button role="tab" aria-selected={tab === "design"} onClick={() => setTab("design")}>Card design</button>
      </div>
      {tab === "staff" ? <StaffTab /> : <DesignTab />}
    </div>
  );
}
