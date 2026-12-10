"use client";

import { useEffect, useState } from "react";
import { useApi } from "@/lib/api";
import { Alert, Avatar, Loading, Qr, useLoad } from "@/components/ui/kit";
import Icon from "@/components/ui/Icon";
import "./card.css";

const THEMES = { green: "PSF green", deep: "Deep green", orange: "PSF orange", light: "Light" };
const PUBLIC = (process.env.NEXT_PUBLIC_PUBLIC_SITE_URL || "https://psf.org.rw").replace(/\/$/, "");

function vcard(c) {
  const esc = (v) => String(v || "").replace(/[,;\\]/g, (m) => `\\${m}`).replace(/\n/g, "\\n");
  return ["BEGIN:VCARD", "VERSION:3.0", `FN:${esc(c.full_name)}`, `ORG:Private Sector Federation (PSF)${c.department ? `;${esc(c.department)}` : ""}`,
    `TITLE:${esc(c.headline || c.position)}`, c.show_phone && c.phone && `TEL;TYPE=WORK,VOICE:${c.phone}`,
    c.show_email && c.email && `EMAIL;TYPE=WORK:${c.email}`, c.website_url && `URL:${c.website_url}`,
    c.linkedin_url && `X-SOCIALPROFILE;TYPE=linkedin:${c.linkedin_url}`, `URL;TYPE=PSF:${PUBLIC}/staff/${c.slug}`, "END:VCARD"].filter(Boolean).join("\r\n");
}

function Preview({ c }) {
  return (
    <article className={`bcard bcard--${c.theme}`}>
      <div className="bcard__head">
        <img loading="lazy" decoding="async" src="/logo/logo-icon.png" alt="" className="bcard__logo" />
        <span>Private Sector Federation</span>
      </div>
      <div className="bcard__body">
        <Avatar src={c.photo} name={c.full_name} size={84} />
        <h2>{c.full_name}</h2>
        <p className="bcard__title">{c.headline || c.position}</p>
        {c.department && <p className="bcard__dept">{c.department}</p>}
        {c.about && <p className="bcard__about">{c.about}</p>}
        <div className="bcard__links">
          {c.show_phone && c.phone && <span><Icon name="message" size={15} /> {c.phone}</span>}
          {c.show_email && c.email && <span><Icon name="send" size={15} /> {c.email}</span>}
          {c.linkedin_url && <span><Icon name="external" size={15} /> LinkedIn</span>}
          {c.x_handle && <span><Icon name="external" size={15} /> @{c.x_handle.replace(/^@/, "")}</span>}
        </div>
      </div>
    </article>
  );
}

export default function MyCard() {
  const api = useApi();
  const st = useLoad("/api/v1/me/business-card");
  const [c, setC] = useState(null);
  const [msg, setMsg] = useState({ ok: "", err: "" });
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (st.data) setC({ ...st.data, phone: st.data.phone || "", email: st.data.email || "", whatsapp: st.data.whatsapp || "", linkedin_url: st.data.linkedin_url || "", x_handle: st.data.x_handle || "", website_url: st.data.website_url || "", headline: st.data.headline || "" });
  }, [st.data]);
  if (!c) return <Loading state={st}>{() => null}</Loading>;
  const set = (k) => (e) => setC({ ...c, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value });
  const url = `${PUBLIC}/staff/${c.slug}`;

  const save = async (publish) => {
    setBusy(true);
    setMsg({ ok: "", err: "" });
    const body = { slug: c.slug, headline: c.headline || null, about: c.about, phone: c.phone || null, email: c.email || null, show_phone: c.show_phone,
      show_email: c.show_email, whatsapp: c.whatsapp || null, linkedin_url: c.linkedin_url || null, x_handle: c.x_handle || null,
      website_url: c.website_url || null, theme: c.theme, is_published: publish ?? c.is_published };
    try {
      const r = await api("/api/v1/me/business-card", { method: "PUT", body });
      setC({ ...c, ...r, phone: r.phone || "", email: r.email || "", whatsapp: r.whatsapp || "", linkedin_url: r.linkedin_url || "", x_handle: r.x_handle || "", website_url: r.website_url || "", headline: r.headline || "" });
      setMsg({ ok: r.is_published ? "Saved. Your card is live." : "Saved. Your card is private until you publish it.", err: "" });
    } catch (e) {
      setMsg({ ok: "", err: e.message });
    } finally {
      setBusy(false);
    }
  };
  const download = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([vcard(c)], { type: "text/vcard" }));
    a.download = `${c.slug}.vcf`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <div className="ui-page">
      <header className="ui-head">
        <div>
          <span className="ui-kicker">My space</span>
          <h1>My business card</h1>
          <p>A digital card people can open from a link or QR code, save to their phone and use to reach you. Your name, photo and position come from your profile.</p>
        </div>
        <div className="ui-head__actions">
          {c.is_published && <a className="ui-btn ui-btn--ghost" href={url} target="_blank" rel="noreferrer"><Icon name="external" /> Open live card</a>}
          <button className={`ui-btn ${c.is_published ? "ui-btn--ghost" : "ui-btn--accent"}`} disabled={busy} onClick={() => save(!c.is_published)}>
            {c.is_published ? "Unpublish" : "Publish card"}
          </button>
        </div>
      </header>
      <Alert kind="ok">{msg.ok}</Alert>
      <Alert>{msg.err}</Alert>
      <div className="ui-split">
        <section className="ui-card">
          <form className="ui-form" onSubmit={(e) => { e.preventDefault(); save(); }}>
            <label className="ui-field">Card address <small>{PUBLIC}/staff/…</small>
              <input required pattern="[a-z0-9]+(-[a-z0-9]+)*" minLength={3} maxLength={80} value={c.slug} onChange={(e) => setC({ ...c, slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "") })} />
            </label>
            <label className="ui-field">Title shown on card <small>Leave empty to use your position</small><input maxLength={150} value={c.headline} onChange={set("headline")} placeholder={c.position || ""} /></label>
            <label className="ui-field">About <small>{600 - (c.about || "").length} characters left</small><textarea maxLength={600} value={c.about} onChange={set("about")} placeholder="What you help businesses with" /></label>
            <div className="ui-row">
              <label className="ui-field">Phone<input type="tel" pattern="\+?[0-9]{9,15}" value={c.phone} onChange={set("phone")} /></label>
              <label className="ui-field">Email<input type="email" value={c.email} onChange={set("email")} /></label>
            </div>
            <div className="ui-row">
              <label className="ui-check"><input type="checkbox" checked={c.show_phone} onChange={set("show_phone")} />Show phone</label>
              <label className="ui-check"><input type="checkbox" checked={c.show_email} onChange={set("show_email")} />Show email</label>
            </div>
            <div className="ui-row">
              <label className="ui-field">WhatsApp<input type="tel" pattern="\+?[0-9]{9,15}" value={c.whatsapp} onChange={set("whatsapp")} placeholder="+2507…" /></label>
              <label className="ui-field">X (Twitter)<input value={c.x_handle} onChange={set("x_handle")} placeholder="@handle" /></label>
            </div>
            <label className="ui-field">LinkedIn<input type="url" value={c.linkedin_url} onChange={set("linkedin_url")} placeholder="https://www.linkedin.com/in/…" /></label>
            <label className="ui-field">Website<input type="url" value={c.website_url} onChange={set("website_url")} placeholder="https://" /></label>
            <fieldset className="ui-field" style={{ border: 0 }}>Theme
              <div className="ui-chips">{Object.entries(THEMES).map(([k, l]) => <button type="button" key={k} className="ui-chip" aria-pressed={c.theme === k} onClick={() => setC({ ...c, theme: k })}>{l}</button>)}</div>
            </fieldset>
            <div className="ui-toolbar"><button className="ui-btn" disabled={busy}><Icon name="check" /> Save</button><button type="button" className="ui-btn ui-btn--ghost" onClick={download}><Icon name="download" /> Download vCard</button></div>
          </form>
        </section>
        <div className="ui-page ui-sticky">
          <Preview c={c} />
          <section className="ui-card" style={{ display: "flex", gap: 16, alignItems: "center" }}>
            <Qr value={url} size={104} label="QR code of your card" />
            <div style={{ display: "grid", gap: 8 }}>
              <span className={`ui-badge ${c.is_published ? "ui-badge--green" : ""}`}>{c.is_published ? "Live" : "Private"}</span>
              <span className="ui-mono" style={{ wordBreak: "break-all" }}>{url}</span>
              <button type="button" className="ui-btn ui-btn--ghost ui-btn--sm" onClick={() => navigator.clipboard?.writeText(url).then(() => setMsg({ ok: "Link copied.", err: "" }))}><Icon name="copy" /> Copy link</button>
            </div>
          </section>
          <p className="ui-muted">{c.view_count || 0} views. To change your photo or name, edit <a href="/dashboard/profile">My profile</a>.</p>
        </div>
      </div>
    </div>
  );
}
