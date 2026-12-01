"use client";
// Convert to PDF (GUIDE-022): Word, Excel, PowerPoint or OpenDocument → PDF on PSF's own server (LibreOffice).
// Nothing goes to an outside website; the file is deleted on the server right after conversion.
import { useRef, useState } from "react";
import { useAuth } from "@/lib/auth/context";
import { fmtBytes } from "@/lib/api";
import { Alert, useLoad } from "@/components/ui/kit";
import Icon from "@/components/ui/Icon";

export default function ConvertPage() {
  const { accessToken } = useAuth();
  const info = useLoad("/api/v1/tools/convert-pdf");
  const [files, setFiles] = useState([]);
  const [drag, setDrag] = useState(false);
  const ref = useRef(null);
  const accepts = info.data?.accepts || [];

  const add = (list) => setFiles((f) => [...f, ...Array.from(list || []).map((file) => ({ file, state: "waiting" }))]);
  const update = (i, patch) => setFiles((f) => f.map((x, j) => (j === i ? { ...x, ...patch } : x)));

  async function convert(i) {
    const { file } = files[i];
    update(i, { state: "converting", error: null });
    const fd = new FormData();
    fd.append("file", file);
    try {
      const r = await fetch("/api/v1/tools/convert-pdf", { method: "POST", body: fd, credentials: "include", headers: { Authorization: `Bearer ${accessToken}` } });
      if (!r.ok) { const d = await r.json().catch(() => ({})); throw new Error(d.detail || `Failed (${r.status})`); }
      const blob = await r.blob();
      update(i, { state: "done", url: URL.createObjectURL(blob), name: file.name.replace(/\.[^.]+$/, "") + ".pdf", size: blob.size });
    } catch (e) { update(i, { state: "error", error: e.message }); }
  }
  const convertAll = async () => { for (let i = 0; i < files.length; i++) if (files[i].state === "waiting") await convert(i); };

  return (
    <div className="ui-page">
      <header className="ui-head">
        <div>
          <span className="ui-kicker">Tools</span>
          <h1>Convert to PDF</h1>
          <p>Word, Excel, PowerPoint or OpenDocument files become PDFs on PSF's own server. Nothing is sent to an outside website, and the file is deleted right after.</p>
        </div>
      </header>
      {info.data && !info.data.available && <Alert kind="warning">The converter is not installed on this server yet. IT: <code>sudo apt install -y libreoffice-writer-nogui libreoffice-calc-nogui libreoffice-impress-nogui</code></Alert>}
      <div
        className="ui-card"
        role="button" tabIndex={0}
        onClick={() => ref.current?.click()}
        onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && ref.current?.click()}
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); add(e.dataTransfer.files); }}
        style={{ textAlign: "center", padding: 34, cursor: "pointer", border: `2px dashed ${drag ? "var(--brand)" : "var(--border-strong)"}`, background: drag ? "var(--brand-soft)" : undefined }}
      >
        <Icon name="upload" size={26} />
        <p style={{ fontWeight: 700, marginTop: 8 }}>Drop files here or click to choose</p>
        <p className="ui-muted" style={{ fontSize: 12.5 }}>{accepts.join(" ") || ".docx .xlsx .pptx …"} · up to {info.data?.max_mb || 25} MB each</p>
        <input ref={ref} type="file" multiple hidden accept={accepts.join(",")} onChange={(e) => { add(e.target.files); e.target.value = ""; }} />
      </div>
      {files.length > 0 && (
        <section className="ui-card">
          <div className="ui-toolbar" style={{ justifyContent: "space-between" }}>
            <b>{files.length} file{files.length > 1 ? "s" : ""}</b>
            <div className="ui-toolbar">
              <button className="ui-btn ui-btn--ghost" onClick={() => setFiles([])}>Clear</button>
              <button className="ui-btn" disabled={!files.some((f) => f.state === "waiting")} onClick={convertAll}><Icon name="file" /> Convert</button>
            </div>
          </div>
          <ul style={{ listStyle: "none", padding: 0, margin: "12px 0 0", display: "grid", gap: 8 }}>
            {files.map((f, i) => (
              <li key={i} style={{ display: "flex", alignItems: "center", gap: 10, justifyContent: "space-between", flexWrap: "wrap", padding: "10px 12px", border: "1px solid var(--border)", borderRadius: 10 }}>
                <span><b>{f.file.name}</b> <span className="ui-muted">· {fmtBytes(f.file.size)}</span></span>
                {f.state === "waiting" && <span className="ui-badge">Ready</span>}
                {f.state === "converting" && <span className="ui-badge ui-badge--blue">Converting…</span>}
                {f.state === "error" && <span className="ui-badge ui-badge--orange" title={f.error}>{f.error}</span>}
                {f.state === "done" && <a className="ui-btn ui-btn--sm" href={f.url} download={f.name}><Icon name="download" /> {f.name} · {fmtBytes(f.size)}</a>}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
