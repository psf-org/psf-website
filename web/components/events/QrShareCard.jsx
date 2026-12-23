"use client";
// GUIDE-031-Fix2: a portrait share card for an event's feedback QR code, made in the browser (no server work):
// 1080 × 1920 PNG for WhatsApp status / Instagram story, and a portrait PDF-ready page (print → Save as PDF).
// Big QR in the middle, the event's name, dates and venue, the short link and the PSF colours.
import { useEffect, useRef, useState } from "react";
import qrcode from "qrcode-generator";

const W = 1080, H = 1920;
const SITE = (process.env.NEXT_PUBLIC_PUBLIC_SITE_URL || "https://psf.org.rw").replace(/\/$/, "");
const fmt = (d) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Kigali" });

function wrap(ctx, text, maxW) {
  const words = String(text || "").split(/\s+/);
  const lines = [];
  let line = "";
  for (const w of words) {
    const t = line ? `${line} ${w}` : w;
    if (ctx.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t;
  }
  if (line) lines.push(line);
  return lines.slice(0, 3);
}

async function draw(canvas, ev, heading) {
  const ctx = canvas.getContext("2d");
  canvas.width = W; canvas.height = H;
  // background
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, "#064e3b"); g.addColorStop(1, "#022c22");
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "rgba(255,255,255,.05)";
  for (let i = 0; i < 9; i += 1) { ctx.beginPath(); ctx.arc(W * (i % 3) / 2, 260 * i, 220, 0, Math.PI * 2); ctx.fill(); }
  // logo
  await new Promise((res) => {
    const img = new Image();
    img.onload = () => { ctx.drawImage(img, W / 2 - 70, 110, 140, 140); res(); };
    img.onerror = res;
    img.src = "/logo/logo-icon.png";
  });
  ctx.textAlign = "center";
  ctx.fillStyle = "#fbbf24"; ctx.font = "800 34px system-ui, sans-serif";
  ctx.fillText("PRIVATE SECTOR FEDERATION · RWANDA", W / 2, 310);
  ctx.fillStyle = "#fff"; ctx.font = "800 72px system-ui, sans-serif";
  let y = 430;
  for (const l of wrap(ctx, heading, W - 160)) { ctx.fillText(l, W / 2, y); y += 84; }
  ctx.fillStyle = "#d1fae5"; ctx.font = "600 40px system-ui, sans-serif";
  for (const l of wrap(ctx, ev.title_en, W - 160)) { ctx.fillText(l, W / 2, y + 10); y += 52; }
  // QR card
  const url = `${SITE}/events/${ev.slug}#feedback`;
  const qr = qrcode(0, "H"); qr.addData(url); qr.make();
  const n = qr.getModuleCount();
  const box = 760, x0 = (W - box) / 2, y0 = Math.max(y + 50, 720);
  ctx.fillStyle = "#fff";
  ctx.beginPath(); ctx.roundRect(x0, y0, box, box, 40); ctx.fill();
  const pad = 50, cell = Math.floor((box - pad * 2) / n), off = (box - cell * n) / 2;
  ctx.fillStyle = "#022c22";
  for (let r = 0; r < n; r += 1) for (let c = 0; c < n; c += 1) if (qr.isDark(r, c)) ctx.fillRect(x0 + off + c * cell, y0 + off + r * cell, cell, cell);
  // under the QR
  let yy = y0 + box + 80;
  ctx.fillStyle = "#fff"; ctx.font = "800 46px system-ui, sans-serif";
  ctx.fillText("Scan · Sikana · Scannez", W / 2, yy); yy += 64;
  ctx.fillStyle = "#a7f3d0"; ctx.font = "600 34px system-ui, sans-serif";
  const when = ev.starts_at ? (ev.ends_at && fmt(ev.ends_at) !== fmt(ev.starts_at) ? `${fmt(ev.starts_at)} – ${fmt(ev.ends_at)}` : fmt(ev.starts_at)) : "";
  for (const l of [when, ev.location_name].filter(Boolean)) { ctx.fillText(l, W / 2, yy); yy += 48; }
  ctx.fillStyle = "#fde68a"; ctx.font = "700 32px ui-monospace, monospace";
  ctx.fillText(`${SITE.replace(/^https?:\/\//, "")}/events/${ev.slug}`.slice(0, 52), W / 2, Math.min(yy + 20, H - 120));
  // PSF orange / green band
  ctx.fillStyle = "#ee7f24"; ctx.fillRect(0, H - 40, W * 0.62, 40);
  ctx.fillStyle = "#1a7a3f"; ctx.fillRect(W * 0.62, H - 40, W * 0.38, 40);
}

export default function QrShareCard({ ev }) {
  const ref = useRef(null);
  const [heading, setHeading] = useState("How is it going? Tell us!");
  const [ready, setReady] = useState(false);
  useEffect(() => { if (ev && ref.current) { setReady(false); draw(ref.current, ev, heading).then(() => setReady(true)); } }, [ev, heading]);
  if (!ev) return null;
  const png = () => {
    const a = document.createElement("a");
    a.href = ref.current.toDataURL("image/png");
    a.download = `feedback-qr-${ev.slug}.png`;
    a.click();
  };
  const pdf = () => {
    const w = window.open("", "_blank");
    if (!w) return;
    const src = ref.current.toDataURL("image/png");
    w.document.write(`<!doctype html><title>Feedback QR · ${ev.title_en.replace(/</g, "")}</title>
      <style>@page{size:A4 portrait;margin:0}html,body{margin:0;height:100%;background:#022c22}
      img{display:block;height:100vh;margin:0 auto;max-width:100%;object-fit:contain}</style>
      <img src="${src}" onload="setTimeout(()=>print(),200)">`);
    w.document.close();
  };
  return (
    <div className="qrs">
      <canvas ref={ref} className="qrs__canvas" aria-label="Preview of the QR share card" />
      <div className="qrs__side">
        <label className="fabric-label">Big line on the card
          <input className="fabric-input" value={heading} maxLength={60} onChange={(e) => setHeading(e.target.value)} />
        </label>
        <p className="qrs__note">Portrait 1080 × 1920: good for WhatsApp status, Instagram stories and printing. The QR opens the feedback form of <b>{ev.title_en}</b>.</p>
        <div className="qrs__btns">
          <button type="button" className="fabric-button fabric-button--primary" disabled={!ready} onClick={png}>Download image (PNG)</button>
          <button type="button" className="fabric-button fabric-button--secondary" disabled={!ready} onClick={pdf}>Save as PDF</button>
          <a className="fabric-button fabric-button--ghost" href={`${SITE}/events/${ev.slug}/feedback-poster`} target="_blank" rel="noopener noreferrer">A4 poster</a>
        </div>
      </div>
      <style>{`
        .qrs { display: grid; grid-template-columns: 220px minmax(0, 1fr); gap: 18px; align-items: start; padding: 14px; border: 1px solid #e2e8f0; border-radius: 14px; background: #f8fafc; margin: 10px 0 16px; }
        .qrs__canvas { width: 220px; height: auto; aspect-ratio: 9 / 16; border-radius: 12px; box-shadow: 0 10px 24px -14px rgba(0,0,0,.5); }
        .qrs__side { display: grid; gap: 10px; }
        .qrs__note { margin: 0; color: #475569; font-size: 13.5px; }
        .qrs__btns { display: flex; gap: 8px; flex-wrap: wrap; }
        @media (max-width: 640px) { .qrs { grid-template-columns: 1fr; } .qrs__canvas { width: 160px; } }
      `}</style>
    </div>
  );
}
