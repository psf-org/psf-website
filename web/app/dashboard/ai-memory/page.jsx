"use client";
// AI assistant memory (GUIDE-022). Staff and cluster heads write answers and the different ways people ask them;
// "Update AI memory" copies the site's public articles, events, clusters and newsletters so the assistant can point
// to them; "Try a question" shows exactly what a visitor would get.
import { useState } from "react";
import { fmtDateTime, useApi } from "@/lib/api";
import { Alert, Loading, Modal, useLoad } from "@/components/ui/kit";
import Icon from "@/components/ui/Icon";

const KIND = { answer: "Staff answer", article: "Article", event: "Event", cluster: "Cluster", newsletter: "Newsletter", page: "Page" };
const SRC = { memory: "AI memory", learned: "a reused staff answer", builtin: "built-in PSF facts", content: "site content",
  "local-ai": "PSF AI on our server", remote: "remote AI", fallback: "no answer: it asks the visitor to contact PSF" };
const EMPTY = { title: "", questions: "", body: "", url: "", cluster_id: "", language: "en", is_active: true };

function Editor({ item, clusters, onDone, onClose }) {
  const api = useApi();
  const [f, setF] = useState(item ? { ...EMPTY, ...item, url: item.url || "", cluster_id: item.cluster_id || "" } : EMPTY);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const content = item && item.kind !== "answer";
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value }));
  const save = async () => {
    setBusy(true); setErr("");
    const body = { ...f, url: f.url || null, cluster_id: f.cluster_id ? Number(f.cluster_id) : null };
    delete body.kind; delete body.knowledge_id; delete body.created_at; delete body.updated_at; delete body.updated_by_name;
    try {
      await api(item ? `/api/v1/admin/ai-knowledge/${item.knowledge_id}` : "/api/v1/admin/ai-knowledge", { method: item ? "PUT" : "POST", body });
      onDone();
    } catch (x) { setErr(x.message); setBusy(false); }
  };
  return (
    <Modal title={item ? (content ? `Site content: ${item.title}` : "Edit answer") : "New answer"} onClose={onClose} wide>
      <div className="ui-form">
        {content ? (
          <p className="ui-muted">This text comes from the {KIND[item.kind].toLowerCase()} on the site and is refreshed by "Update AI memory". You can only switch it off for the assistant.</p>
        ) : (
          <>
            <label className="ui-field">Topic (short)<input maxLength={300} value={f.title} onChange={set("title")} placeholder="PSF head office location" /></label>
            <label className="ui-field">Ways people ask it (one per line)
              <textarea maxLength={4000} value={f.questions} onChange={set("questions")} placeholder={"Where is PSF HQ?\nWhere is PSF located?\nWhere is the main office of PSF?"} style={{ minHeight: 110 }} />
            </label>
            <label className="ui-field">Answer (plain words, 1–4 sentences)<textarea maxLength={6000} value={f.body} onChange={set("body")} style={{ minHeight: 130 }} /></label>
            <div className="ui-grid ui-grid--3">
              <label className="ui-field">Link (optional)<input value={f.url} onChange={set("url")} placeholder="/contact" /></label>
              <label className="ui-field">Cluster<select value={f.cluster_id} onChange={set("cluster_id")}>
                <option value="">All of PSF</option>
                {clusters.map((c) => <option key={c.cluster_id} value={c.cluster_id}>{c.name_en}</option>)}
              </select></label>
              <label className="ui-field">Language<select value={f.language} onChange={set("language")}>
                <option value="en">English</option><option value="fr">French</option><option value="rw">Kinyarwanda</option>
              </select></label>
            </div>
          </>
        )}
        <label className="ui-check"><input type="checkbox" checked={f.is_active} onChange={set("is_active")} />The assistant may use this</label>
        <Alert>{err}</Alert>
        <div className="ui-toolbar">
          <button className="ui-btn" disabled={busy || (!content && (f.title.trim().length < 3 || f.body.trim().length < 5))} onClick={save}><Icon name="check" /> Save</button>
          <button className="ui-btn ui-btn--ghost" onClick={onClose}>Cancel</button>
        </div>
      </div>
    </Modal>
  );
}

export default function AiMemoryPage() {
  const api = useApi();
  const [kind, setKind] = useState("answer");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const st = useLoad(`/api/v1/admin/ai-knowledge?kind=${kind}&page=${page}&size=25${q.trim() ? `&q=${encodeURIComponent(q.trim())}` : ""}`, [kind, page, q]);
  const stats = useLoad("/api/v1/admin/ai-knowledge/stats");
  const clusters = useLoad("/api/v1/public/clusters");
  const [edit, setEdit] = useState(null);
  const [msg, setMsg] = useState(null);
  const [tryQ, setTryQ] = useState("");
  const [tried, setTried] = useState(null);
  const [busy, setBusy] = useState(false);
  const cl = clusters.data?.items || [];
  const clName = (id) => cl.find((c) => c.cluster_id === id)?.name_en;

  const rebuild = async () => {
    setBusy(true); setMsg(null);
    try {
      const r = await api("/api/v1/admin/ai-knowledge/rebuild", { method: "POST" });
      const n = Object.values(r.copied).reduce((a, b) => a + b, 0);
      setMsg({ kind: "success", text: `AI memory updated: ${n} pages read (${Object.entries(r.copied).map(([k, v]) => `${v} ${k}s`).join(", ")}), ${r.removed} removed.` });
      st.reload(); stats.reload();
    } catch (x) { setMsg({ kind: "error", text: x.message }); }
    setBusy(false);
  };
  const tryIt = async (e) => {
    e.preventDefault();
    if (tryQ.trim().length < 2) return;
    setTried({ loading: true });
    try { setTried(await api("/api/v1/admin/ai-knowledge/try", { method: "POST", body: { question: tryQ } })); }
    catch (x) { setTried({ error: x.message }); }
  };
  const s = stats.data;

  return (
    <div className="ui-page">
      <header className="ui-head">
        <div>
          <span className="ui-kicker">Engagement</span>
          <h1>AI assistant memory</h1>
          <p>What "Ask PSF" knows. Write answers (for all of PSF or for your cluster) with the different ways people ask them, and update its memory from the site's public content. Pictures are not read yet.</p>
        </div>
        <div className="ui-toolbar">
          <button className="ui-btn ui-btn--ghost" disabled={busy} onClick={rebuild}><Icon name="history" /> {busy ? "Reading the site…" : "Update AI memory"}</button>
          <button className="ui-btn" onClick={() => setEdit({})}><Icon name="plus" /> New answer</button>
        </div>
      </header>
      {msg && <Alert kind={msg.kind}>{msg.text}</Alert>}

      {s && (
        <div className="ui-grid ui-grid--4">
          <div className="ui-stat ui-stat--good"><span className="ui-stat__label">Staff answers</span><span className="ui-stat__value">{s.by_kind.answer || 0}</span></div>
          <div className="ui-stat"><span className="ui-stat__label">Site pages in memory</span><span className="ui-stat__value">{Object.entries(s.by_kind).filter(([k]) => k !== "answer").reduce((n, [, v]) => n + v, 0)}</span></div>
          <div className="ui-stat"><span className="ui-stat__label">Last update</span><span className="ui-stat__value" style={{ fontSize: 15 }}>{s.last_update ? fmtDateTime(s.last_update) : "never"}</span></div>
          <div className="ui-stat"><span className="ui-stat__label">Engine</span><span className="ui-stat__value" style={{ fontSize: 15 }}>{s.provider === "ollama" ? "PSF AI on our server" : s.provider === "remote" ? "Remote AI" : "PSF answers + site search"}</span></div>
        </div>
      )}

      <section className="ui-card">
        <form onSubmit={tryIt} className="ui-toolbar" style={{ flexWrap: "wrap" }}>
          <input className="ui-input" style={{ flex: 1, minWidth: 240 }} value={tryQ} onChange={(e) => setTryQ(e.target.value)} placeholder='Try a question, e.g. "where is psf hq"' />
          <button className="ui-btn ui-btn--ghost" type="submit"><Icon name="send" /> Try</button>
        </form>
        {tried?.loading && <p className="ui-muted">Thinking…</p>}
        {tried?.error && <Alert>{tried.error}</Alert>}
        {tried?.answer && (
          <div style={{ marginTop: 10 }}>
            <p style={{ whiteSpace: "pre-wrap" }}>{tried.answer.replace(/\*\*/g, "")}</p>
            <p className="ui-muted" style={{ fontSize: 12 }}>From {SRC[tried.source] || tried.source} · confidence {Math.round((tried.confidence || 0) * 100)}% · understood: {tried.understood.join(", ")}</p>
          </div>
        )}
      </section>

      <div className="ui-toolbar" style={{ flexWrap: "wrap" }}>
        <div className="ui-chips">
          {[["answer", "Staff answers"], ["content", "Site content"], ["all", "Everything"]].map(([k, l]) => (
            <button key={k} className="ui-chip" aria-pressed={kind === k} onClick={() => { setKind(k); setPage(1); }}>{l}</button>
          ))}
        </div>
        <input className="ui-input" style={{ maxWidth: 280 }} value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} placeholder="Search" />
      </div>

      <Loading state={st}>{(data) => (<>
        {data && (data.items.length === 0 ? (
          <div className="ui-card ui-empty">{kind === "answer" ? "No staff answers yet. Add the questions visitors ask most." : "Nothing here yet. Press \"Update AI memory\"."}</div>
        ) : (
          <div className="ui-table-wrap">
            <table className="ui-table">
              <thead><tr><th>Topic</th><th>Type</th><th>Cluster</th><th>Updated</th><th /></tr></thead>
              <tbody>
                {data.items.map((r) => (
                  <tr key={r.knowledge_id} style={{ opacity: r.is_active ? 1 : 0.55 }}>
                    <td><b>{r.title}</b>{r.questions && <div className="ui-muted" style={{ fontSize: 12 }}>{r.questions.split("\n").filter(Boolean).slice(0, 2).join(" · ")}</div>}</td>
                    <td><span className={`ui-badge ${r.kind === "answer" ? "ui-badge--green" : ""}`}>{KIND[r.kind]}</span>{!r.is_active && <span className="ui-badge" style={{ marginLeft: 6 }}>off</span>}</td>
                    <td>{clName(r.cluster_id) || "All"}</td>
                    <td className="ui-muted">{fmtDateTime(r.updated_at)}{r.updated_by_name ? ` · ${r.updated_by_name}` : ""}</td>
                    <td style={{ whiteSpace: "nowrap" }}>
                      <button className="ui-btn ui-btn--ghost ui-btn--sm" onClick={() => setEdit(r)}>Edit</button>
                      {r.kind === "answer" && (
                        <button className="ui-btn ui-btn--ghost ui-btn--sm" onClick={async () => { if (window.confirm("Delete this answer? The assistant stops using it.")) { await api(`/api/v1/admin/ai-knowledge/${r.knowledge_id}`, { method: "DELETE" }); st.reload(); stats.reload(); } }}>Delete</button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ))}
        {data?.pages > 1 && (
          <div className="ui-toolbar">
            <button className="ui-btn ui-btn--ghost" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
            <span className="ui-muted">Page {page} of {data.pages}</span>
            <button className="ui-btn ui-btn--ghost" disabled={page >= data.pages} onClick={() => setPage(page + 1)}>Next</button>
          </div>
        )}
      </>)}</Loading>

      {edit && <Editor item={edit.knowledge_id ? edit : null} clusters={cl} onClose={() => setEdit(null)} onDone={() => { setEdit(null); st.reload(); stats.reload(); }} />}
    </div>
  );
}
