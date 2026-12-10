"use client";
// Step 16 (GUIDE-026): one simple editor, the same for the 5 clusters.
//   Page     tagline, short description, the page text in Markdown (headings, lists, images), cover picture
//   Links    the cluster's own website (if any) and an optional "More information" button
//   Leaders  current head + chairperson come from Staff (read-only here); former heads are added with their dates
// Associations, other languages and status: "Advanced".
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { useApi } from "@/lib/api";
import { useAuth } from "@/lib/auth/context";
import { uploadClusterCover } from "@/lib/admin/clusters/api";
import { uploadBodyImage } from "@/lib/articles/api";
import MarkdownEditor from "@/components/forms/MarkdownEditor";
import "../clusters-admin.css";

const PUBLIC_SITE = process.env.NEXT_PUBLIC_PUBLIC_SITE_URL || "https://psf.org.rw";
const EMPTY_PAST = { name: "", title: "Head of Cluster", organization: "", term_start: "", term_end: "" };

export default function ClusterEditor() {
  const { cluster_id: id } = useParams();
  const api = useApi();
  const { accessToken } = useAuth();
  const [c, setC] = useState(null);
  const [f, setF] = useState(null);
  const [past, setPast] = useState(EMPTY_PAST);
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const d = await api(`/api/v1/content/cluster-pages/${id}`);
      setC(d);
      setF({ tagline_en: d.tagline_en || "", description_en: d.description_en || "", content_en: d.content_en || "",
             website_url: d.website_url || "", show_more_info: d.show_more_info, more_info_url: d.more_info_url || "",
             more_info_label: d.more_info_label || "" });
    } catch (e) { setMsg({ err: true, text: e.message }); }
  }, [api, id]);
  useEffect(() => { load(); }, [load]);

  async function save(e) {
    e?.preventDefault();
    setBusy(true); setMsg(null);
    try {
      await api(`/api/v1/content/cluster-pages/${id}`, { method: "PUT", body: f });
      setMsg({ text: "Saved. The website shows it within a minute." });
    } catch (x) { setMsg({ err: true, text: x.message }); } finally { setBusy(false); }
  }
  async function cover(file) {
    if (!file) return;
    try { const r = await uploadClusterCover(accessToken, id, file); setC((p) => ({ ...p, cover: r.cover_image_path || p.cover })); load(); }
    catch (x) { setMsg({ err: true, text: x.body?.detail || x.message }); }
  }
  async function sync() {
    try { const r = await api(`/api/v1/content/cluster-pages/${id}/sync-leader`, { method: "POST" }); setC((p) => ({ ...p, leaders: r.leaders })); }
    catch (x) { setMsg({ err: true, text: x.message }); }
  }
  async function addPast(e) {
    e.preventDefault();
    try {
      const r = await api(`/api/v1/content/cluster-pages/${id}/past-leaders`, { method: "POST", body: past });
      setC((p) => ({ ...p, leaders: r.leaders })); setPast(EMPTY_PAST);
    } catch (x) { setMsg({ err: true, text: x.message }); }
  }
  async function delPast(l) {
    if (!confirm(`Remove ${l.name} from the former heads?`)) return;
    try { const r = await api(`/api/v1/content/cluster-pages/${id}/past-leaders/${l.leader_id}`, { method: "DELETE" }); setC((p) => ({ ...p, leaders: r.leaders })); }
    catch (x) { setMsg({ err: true, text: x.message }); }
  }

  if (!c || !f) return <div className="psf-page"><p>{msg?.text || "Loading…"}</p></div>;
  const current = c.leaders.find((l) => l.is_current);
  const former = c.leaders.filter((l) => !l.is_current);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value });

  return (
    <div className="psf-page cle">
      <div className="psf-page__header cle__head">
        <div>
          <Link href="/dashboard/content/clusters" className="cle__back">← Clusters</Link>
          <h1 className="psf-page__title">{c.name}</h1>
        </div>
        <div className="cle__head-acts">
          <a className="fabric-button fabric-button--ghost" href={`${PUBLIC_SITE}/clusters/${c.slug}`} target="_blank" rel="noreferrer">View ↗</a>
          <Link className="fabric-button fabric-button--ghost" href={`/dashboard/content/clusters/${id}/advanced`}>Advanced</Link>
          <button className="fabric-button" onClick={save} disabled={busy}>{busy ? "Saving…" : "Save"}</button>
        </div>
      </div>
      {msg && <div className={`psf-auth__alert ${msg.err ? "psf-auth__alert--error" : "psf-auth__alert--ok"}`} role="status">{msg.text}</div>}

      <div className="cle__cols">
        <form className="cle__main" onSubmit={save}>
          <section className="psf-profile__section">
            <h2 className="psf-profile__section-title">Page</h2>
            <label className="fabric-label">Tagline <small>(one line under the name)</small></label>
            <input className="fabric-input" value={f.tagline_en} onChange={set("tagline_en")} maxLength={300} />
            <label className="fabric-label">Short description <small>(cards and search results, 2–3 sentences)</small></label>
            <textarea className="fabric-input" rows={3} value={f.description_en} onChange={set("description_en")} maxLength={2000} />
            <label className="fabric-label">Page text <small>(Markdown: ## heading, - list, **bold**, images)</small></label>
            <MarkdownEditor values={{ en: f.content_en, rw: "", fr: "" }} minHeight={380}
              onChange={(v) => setF((p) => ({ ...p, content_en: v.en }))}
              uploadImage={(file) => uploadBodyImage(accessToken, file)} />
          </section>

          <section className="psf-profile__section">
            <h2 className="psf-profile__section-title">Links</h2>
            <label className="fabric-label">Cluster website <small>(leave empty if the cluster has no site of its own)</small></label>
            <input className="fabric-input" type="url" placeholder="https://…" value={f.website_url} onChange={set("website_url")} />
            <label className="ui-check" style={{ marginTop: 12 }}>
              <input type="checkbox" checked={f.show_more_info} onChange={set("show_more_info")} /> Show a &ldquo;More information&rdquo; button
            </label>
            {f.show_more_info && (
              <div className="cle__row">
                <input className="fabric-input" placeholder="Button text (More information)" value={f.more_info_label} onChange={set("more_info_label")} maxLength={60} />
                <input className="fabric-input" type="url" placeholder="https://… (document, form, page)" value={f.more_info_url} onChange={set("more_info_url")} />
              </div>
            )}
          </section>
        </form>

        <aside className="cle__side">
          <section className="psf-profile__section">
            <h2 className="psf-profile__section-title">Cover picture</h2>
            <div className="cle__cover">{c.cover ? <img loading="lazy" decoding="async" src={c.cover} alt="" /> : <span>No cover</span>}</div>
            <label className="fabric-button fabric-button--ghost cle__upload">
              Change picture<input type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => cover(e.target.files?.[0])} />
            </label>
          </section>

          <section className="psf-profile__section">
            <h2 className="psf-profile__section-title">Leaders</h2>
            <div className="cle__lead">
              <span className="cle__lab">Head (from Staff)</span>
              {current ? <p><b>{current.name}</b><br /><small>{current.title} · since {current.term_start} · {current.duration}</small></p>
                : <p className="cla-warn">Nobody holds the &ldquo;Head of … Cluster&rdquo; position. Set it in Staff → person → position.</p>}
              <span className="cle__lab">Chairperson (from Staff)</span>
              <p>{c.detected_chair ? <b>{c.detected_chair.name}</b> : <small>not set</small>}</p>
              <button type="button" className="fabric-button fabric-button--ghost" onClick={sync}>Refresh from Staff</button>
            </div>
            <span className="cle__lab" style={{ marginTop: 14 }}>Former heads <small>(the website shows the last 3)</small></span>
            <ul className="cle__past">
              {former.map((l) => (
                <li key={l.leader_id}>
                  <span><b>{l.name}</b><small>{l.term_start?.slice(0, 4)} – {l.term_end?.slice(0, 4)} · {l.duration}</small></span>
                  <button type="button" onClick={() => delPast(l)} aria-label={`Remove ${l.name}`}>✕</button>
                </li>
              ))}
              {!former.length && <li className="cle__none">None yet</li>}
            </ul>
            <form className="cle__add" onSubmit={addPast}>
              <input className="fabric-input" placeholder="Full name" value={past.name} onChange={(e) => setPast({ ...past, name: e.target.value })} required minLength={3} />
              <input className="fabric-input" placeholder="Title" value={past.title} onChange={(e) => setPast({ ...past, title: e.target.value })} />
              <div className="cle__row">
                <label>From<input className="fabric-input" type="date" value={past.term_start} onChange={(e) => setPast({ ...past, term_start: e.target.value })} required /></label>
                <label>To<input className="fabric-input" type="date" value={past.term_end} onChange={(e) => setPast({ ...past, term_end: e.target.value })} required /></label>
              </div>
              <button className="fabric-button fabric-button--ghost">Add former head</button>
            </form>
          </section>
        </aside>
      </div>
    </div>
  );
}
