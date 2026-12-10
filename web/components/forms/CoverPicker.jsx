"use client";
// Cover picture: drop or choose a file, see it at the size it is shown publicly, replace or remove it.
// New item: the file is kept here and uploaded right after the item is created (onChange(file)).
// Existing item: pass `src` (current picture) and upload in onChange; `busy` shows progress.
import { useEffect, useRef, useState } from "react";

const TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_MB = 10;

export default function CoverPicker({ src = null, file = null, onChange, busy = false, hint = "", aspect = "16 / 9" }) {
  const input = useRef(null);
  const [preview, setPreview] = useState(null);
  const [drag, setDrag] = useState(false);
  const [err, setErr] = useState(null);

  useEffect(() => {
    if (!file) { setPreview(null); return undefined; }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  function take(f) {
    setErr(null);
    if (!f) return;
    if (!TYPES.includes(f.type)) { setErr("Use a JPEG, PNG or WebP picture."); return; }
    if (f.size > MAX_MB * 1024 * 1024) { setErr(`The picture is larger than ${MAX_MB} MB.`); return; }
    onChange?.(f);
  }

  const shown = preview || src;
  return (
    <div className="psf-coverpick">
      <div
        className={`psf-coverpick__drop${drag ? " is-drag" : ""}${shown ? " has-img" : ""}`}
        style={{ aspectRatio: aspect }}
        role="button"
        tabIndex={0}
        aria-label={shown ? "Replace the cover picture" : "Choose a cover picture"}
        onClick={() => !busy && input.current?.click()}
        onKeyDown={(e) => { if ((e.key === "Enter" || e.key === " ") && !busy) { e.preventDefault(); input.current?.click(); } }}
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); take(e.dataTransfer.files?.[0]); }}
      >
        {shown ? <img loading="lazy" decoding="async" src={shown} alt="" /> : (
          <span className="psf-coverpick__empty">
            <svg width="34" height="34" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M19 5v14H5V5h14m0-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2Zm-4.86 8.86-3 3.87L9 13.14 6 17h12l-3.86-5.14Z"/></svg>
            <strong>Drop a picture here</strong>
            <small>or click to choose · JPEG, PNG, WebP · up to {MAX_MB} MB</small>
          </span>
        )}
        {busy && <span className="psf-coverpick__busy">Uploading…</span>}
      </div>
      <div className="psf-coverpick__bar">
        <button type="button" className="fabric-button fabric-button--ghost" disabled={busy} onClick={() => input.current?.click()}>
          {shown ? "Replace picture" : "Choose picture"}
        </button>
        {file && !busy && (
          <button type="button" className="fabric-button fabric-button--ghost" onClick={() => onChange?.(null)}>Remove</button>
        )}
        {file && <span className="psf-coverpick__name">{file.name} · {(file.size / 1024 / 1024).toFixed(1)} MB</span>}
      </div>
      {err && <div className="psf-auth__alert psf-auth__alert--error" style={{ margin: "8px 0 0" }}>{err}</div>}
      {hint && <p className="psf-page__note" style={{ marginTop: 6 }}>{hint}</p>}
      <input ref={input} type="file" accept={TYPES.join(",")} hidden onChange={(e) => { take(e.target.files?.[0]); e.target.value = ""; }} />
    </div>
  );
}
