"use client";

import { useEffect, useRef, useState } from "react";
import qrcode from "qrcode-generator";
import { initials, useApi } from "@/lib/api";
import Icon from "./Icon";

export function Modal({ title, onClose, wide, children }) {
  useEffect(() => {
    // Escape closes, except while typing in a field (so a half-filled form is not lost). Clicking outside never closes.
    const k = (e) => {
      if (e.key !== "Escape") return;
      const t = document.activeElement;
      if (t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return;
      onClose();
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  return (
    <div className="ui-modal" role="dialog" aria-modal="true" aria-label={title}>
      <div className={`ui-modal__box ${wide ? "ui-modal__box--wide" : ""}`}>
        <div className="ui-modal__head">
          <h2>{title}</h2>
          <button type="button" className="ui-btn ui-btn--ghost ui-btn--icon ui-btn--sm" onClick={onClose} aria-label="Close"><Icon name="x" /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Alert({ kind = "error", children }) {
  if (!children) return null;
  return <div className={`ui-alert ui-alert--${kind}`} role={kind === "error" ? "alert" : "status"}>{children}</div>;
}

export function Bars({ data = [], color, empty = "No data yet" }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  if (!data.length) return <p className="ui-muted">{empty}</p>;
  return (
    <div className="ui-bars">
      {data.map((d) => (
        <div className="ui-bar" key={d.label}>
          <span className="ui-bar__label" title={d.label}>{String(d.label).replace(/_/g, " ")}</span>
          <span className="ui-bar__track"><span className="ui-bar__fill" style={{ width: `${(d.value / max) * 100}%`, background: color }} /></span>
          <span className="ui-bar__val">{d.value}</span>
        </div>
      ))}
    </div>
  );
}

export function Meter({ percent }) {
  const p = Math.max(0, Math.min(100, percent || 0));
  return <div className={`ui-meter ${p > 90 ? "ui-meter--bad" : p > 75 ? "ui-meter--warn" : ""}`}><span style={{ width: `${p}%` }} /></div>;
}

export function Qr({ value, size = 96, color = "#0e5128", label = "QR code" }) {
  if (!value) return null;
  const qr = qrcode(0, "M");
  qr.addData(value);
  qr.make();
  const n = qr.getModuleCount();
  let d = "";
  for (let r = 0; r < n; r += 1) for (let c = 0; c < n; c += 1) if (qr.isDark(r, c)) d += `M${c} ${r}h1v1h-1z`;
  return (
    <svg width={size} height={size} viewBox={`-1 -1 ${n + 2} ${n + 2}`} role="img" aria-label={label} shapeRendering="crispEdges">
      <rect x="-1" y="-1" width={n + 2} height={n + 2} fill="#fff" />
      <path d={d} fill={color} />
    </svg>
  );
}

export function Photo({ src, name, className }) {
  const [bad, setBad] = useState(false);
  useEffect(() => {
    setBad(false);
  }, [src]);
  return src && !bad ? <img loading="lazy" decoding="async" src={src} alt="" className={className} onError={() => setBad(true)} /> : <span className={className}>{initials(name)}</span>;
}

export function Avatar({ src, name, size = 36 }) {
  return (
    <span className="psf-avatar" style={{ width: size, height: size, fontSize: size * 0.36 }}>
      <Photo src={src} name={name} />
    </span>
  );
}

export function StaffSearch({ onPick, placeholder = "Search staff by name or email", exclude = [] }) {
  const api = useApi();
  const [q, setQ] = useState("");
  const [items, setItems] = useState([]);
  const [err, setErr] = useState("");
  const t = useRef(null);
  useEffect(() => {
    clearTimeout(t.current);
    if (q.trim().length < 2) {
      setItems([]);
      return undefined;
    }
    t.current = setTimeout(() => {
      api(`/api/v1/staff?q=${encodeURIComponent(q.trim())}&size=8`)
        .then((d) => { setItems(d.items.filter((i) => !exclude.includes(i.user_id))); setErr(""); })
        .catch((e) => setErr(e.message));
    }, 250);
    return () => clearTimeout(t.current);
  }, [q]);
  return (
    <div style={{ position: "relative" }}>
      <input className="ui-input" value={q} onChange={(e) => setQ(e.target.value)} placeholder={placeholder} aria-label={placeholder} />
      {err && <p className="ui-muted" style={{ marginTop: 6 }}>{err}</p>}
      {items.length > 0 && (
        <div className="psf-topbar__results" style={{ position: "absolute", zIndex: 5 }}>
          {items.map((i) => (
            <a key={i.user_id} href="#" onClick={(e) => { e.preventDefault(); onPick(i); setQ(""); setItems([]); }}>
              <span className="ui-table__person"><Avatar src={i.profile_photo_path} name={i.full_name} size={26} /> {i.full_name}</span>
              <small>{i.email}</small>
            </a>
          ))}
        </div>
      )}
    </div>
  );
}

export function useLoad(path, deps = []) {
  const api = useApi();
  const [state, setState] = useState({ data: null, error: "", loading: true });
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!path) return undefined;
    let alive = true;
    setState((s) => ({ ...s, loading: true }));
    api(path)
      .then((data) => alive && setState({ data, error: "", loading: false }))
      .catch((e) => alive && setState({ data: null, error: e.message, loading: false }));
    return () => {
      alive = false;
    };
  }, [path, tick, ...deps]);
  return { ...state, reload: () => setTick((x) => x + 1) };
}

export function Loading({ state, children }) {
  if (state.loading && !state.data) return <div className="ui-card ui-empty">Loading…</div>;
  if (state.error) return <Alert>{state.error}</Alert>;
  return children(state.data);
}
