"use client";
// Ready-made festive banner pictures (GUIDE-022): Christmas and New Year, drawn in the browser at the exact size
// the site uses (1920×800 for the home carousel, 1600×400 for the advert band). Every text and colour can be
// changed; "Use this picture" hands a PNG to the banner form, which uploads it like any photo.
import { useEffect, useRef, useState } from "react";

export const TEMPLATES = {
  christmas: {
    label: "Christmas",
    headline: "Merry Christmas",
    sub: "Season's greetings from the Private Sector Federation",
    from: "#7f1d1d", to: "#0e5128", accent: "#fcd34d",
  },
  newyear: {
    label: "New Year",
    headline: `Happy New Year ${new Date().getMonth() >= 9 ? new Date().getFullYear() + 1 : new Date().getFullYear()}`,
    sub: "Thank you for growing with PSF. To a prosperous year for Rwandan business",
    from: "#0b1f3a", to: "#0e5128", accent: "#fbbf24",
  },
  plain: {
    label: "PSF green",
    headline: "Private Sector Federation",
    sub: "The voice of Rwandan business",
    from: "#0e5128", to: "#136a35", accent: "#ee7f24",
  },
};

function rand(seed) { let x = seed; return () => { x = (x * 16807) % 2147483647; return (x - 1) / 2147483646; }; }

export function drawBanner(canvas, t, kind) {
  const W = canvas.width, H = canvas.height, ctx = canvas.getContext("2d");
  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, t.from); g.addColorStop(1, t.to);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const r = rand(kind === "christmas" ? 7 : kind === "newyear" ? 11 : 3);
  // soft light circles
  for (let i = 0; i < 6; i++) {
    const x = r() * W, y = r() * H, rad = (0.15 + r() * 0.35) * H;
    const rg = ctx.createRadialGradient(x, y, 0, x, y, rad);
    rg.addColorStop(0, "rgba(255,255,255,0.10)"); rg.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(x, y, rad, 0, Math.PI * 2); ctx.fill();
  }
  if (kind === "christmas") {
    // snow
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    for (let i = 0; i < 140; i++) { const s = 1 + r() * 3.2; ctx.globalAlpha = 0.35 + r() * 0.6; ctx.beginPath(); ctx.arc(r() * W, r() * H, s, 0, Math.PI * 2); ctx.fill(); }
    ctx.globalAlpha = 1;
    // simple tree on the right
    const cx = W * 0.82, base = H * 0.88, th = H * 0.62;
    for (let k = 0; k < 3; k++) {
      const w = th * (0.62 - k * 0.12), top = base - th * (0.38 + k * 0.28);
      ctx.fillStyle = k % 2 ? "#15803d" : "#166534";
      ctx.beginPath(); ctx.moveTo(cx, top); ctx.lineTo(cx - w / 2, top + th * 0.42); ctx.lineTo(cx + w / 2, top + th * 0.42); ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = "#78350f"; ctx.fillRect(cx - th * 0.04, base - th * 0.05, th * 0.08, th * 0.09);
    star(ctx, cx, base - th * 0.98, H * 0.045, t.accent);
    for (let i = 0; i < 14; i++) { ctx.fillStyle = [t.accent, "#ef4444", "#fff"][i % 3]; ctx.beginPath(); ctx.arc(cx + (r() - 0.5) * th * 0.45, base - th * (0.15 + r() * 0.65), H * 0.011, 0, Math.PI * 2); ctx.fill(); }
  } else if (kind === "newyear") {
    // fireworks
    for (let f = 0; f < 4; f++) {
      const x = W * (0.6 + r() * 0.35), y = H * (0.18 + r() * 0.45), n = 26, len = H * (0.10 + r() * 0.12);
      const col = [t.accent, "#f472b6", "#60a5fa", "#34d399"][f % 4];
      ctx.strokeStyle = col; ctx.lineWidth = Math.max(2, H * 0.004); ctx.lineCap = "round";
      for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; ctx.globalAlpha = 0.55 + r() * 0.45;
        ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * len * 0.25, y + Math.sin(a) * len * 0.25); ctx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len); ctx.stroke(); }
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = "rgba(255,255,255,0.8)";
    for (let i = 0; i < 90; i++) { ctx.globalAlpha = 0.25 + r() * 0.6; ctx.fillRect(r() * W, r() * H, 2, 2); }
    ctx.globalAlpha = 1;
  }
  // accent line + texts on the left (the site puts its own title over the left side too, so keep it short)
  const pad = W * 0.06;
  ctx.fillStyle = t.accent; ctx.fillRect(pad, H * 0.30, W * 0.05, Math.max(4, H * 0.012));
  ctx.fillStyle = "#ffffff"; ctx.textBaseline = "alphabetic";
  let size = H * (kind === "plain" ? 0.13 : 0.16);
  ctx.font = `800 ${size}px Inter, system-ui, sans-serif`;
  while (ctx.measureText(t.headline).width > W * 0.62 && size > 20) { size -= 2; ctx.font = `800 ${size}px Inter, system-ui, sans-serif`; }
  ctx.fillText(t.headline, pad, H * 0.30 + size * 1.25);
  const subSize = Math.max(16, size * 0.34);
  ctx.font = `500 ${subSize}px Inter, system-ui, sans-serif`; ctx.fillStyle = "rgba(255,255,255,0.88)";
  wrap(ctx, t.sub, pad, H * 0.30 + size * 1.25 + subSize * 1.8, W * 0.55, subSize * 1.35, 2);
  ctx.font = `700 ${Math.max(12, H * 0.035)}px Inter, system-ui, sans-serif`; ctx.fillStyle = t.accent;
  ctx.fillText("PSF · PRIVATE SECTOR FEDERATION", pad, H * 0.86);
}

function star(ctx, x, y, R, color) {
  ctx.fillStyle = color; ctx.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? R * 0.45 : R; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
  ctx.closePath(); ctx.fill();
}
function wrap(ctx, text, x, y, maxW, lh, maxLines) {
  const words = String(text || "").split(/\s+/); let line = "", n = 0;
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxW && line) { ctx.fillText(line, x, y); y += lh; line = w; if (++n >= maxLines - 1) break; }
    else line = test;
  }
  if (line && n < maxLines) ctx.fillText(line, x, y);
}

export default function BannerTemplates({ placement = "homepage_hero", onUse, onClose }) {
  const [kind, setKind] = useState("christmas");
  const [t, setT] = useState(TEMPLATES.christmas);
  const ref = useRef(null);
  const [W, H] = placement === "site_ad" ? [1600, 400] : [1920, 800];
  useEffect(() => { setT(TEMPLATES[kind]); }, [kind]);
  useEffect(() => { if (ref.current) drawBanner(ref.current, t, kind); }, [t, kind, W, H]);
  const set = (k) => (e) => setT((p) => ({ ...p, [k]: e.target.value }));

  function use() {
    ref.current.toBlob((blob) => {
      if (!blob) return;
      onUse(new File([blob], `psf-${kind}-${W}x${H}.png`, { type: "image/png" }), { title: t.headline, subtitle: t.sub });
    }, "image/png");
  }

  return (
    <div className="bnt">
      <div className="bnt__tabs" role="tablist">
        {Object.entries(TEMPLATES).map(([k, v]) => (
          <button key={k} type="button" role="tab" aria-selected={kind === k} className={kind === k ? "is-on" : ""} onClick={() => setKind(k)}>{v.label}</button>
        ))}
      </div>
      <canvas ref={ref} width={W} height={H} className="bnt__canvas" />
      <div className="bnt__grid">
        <label className="psf-field"><span className="psf-field__label">Headline</span>
          <input className="psf-field__input" value={t.headline} maxLength={60} onChange={set("headline")} /></label>
        <label className="psf-field"><span className="psf-field__label">Second line</span>
          <input className="psf-field__input" value={t.sub} maxLength={120} onChange={set("sub")} /></label>
        <div className="bnt__colors">
          {[["from", "Colour 1"], ["to", "Colour 2"], ["accent", "Accent"]].map(([k, l]) => (
            <label key={k} className="bnt__color"><input type="color" value={t[k]} onChange={set(k)} /><span>{l}</span></label>
          ))}
        </div>
      </div>
      <div className="bnt__actions">
        {onClose && <button type="button" className="fabric-button fabric-button--ghost" onClick={onClose}>Close</button>}
        <button type="button" className="fabric-button fabric-button--primary" onClick={use}>Use this picture</button>
      </div>
    </div>
  );
}
