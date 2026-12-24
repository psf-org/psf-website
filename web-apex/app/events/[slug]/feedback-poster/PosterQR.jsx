"use client";
import { useEffect, useRef, useState } from "react";
import { QRCodeCanvas, QRCodeSVG } from "qrcode.react";

export default function PosterQR({ url }) {
  return <QRCodeSVG value={url} size={1024} level="H" marginSize={2} style={{ width: "100%", height: "100%" }} />;
}
export function PrintButton() {
  return <button type="button" onClick={() => window.print()}>Print / save as PDF</button>;
}

// GUIDE-031-Fix3: share the feedback QR as a portrait picture (1080 × 1920) for WhatsApp status, Instagram stories,
// or a quick link in a chat. Made in the browser; nothing is uploaded.
const W = 1080, H = 1920;
function lines(ctx, text, max) {
  const out = []; let l = "";
  for (const w of String(text || "").split(/\s+/)) { const t = l ? `${l} ${w}` : w; if (ctx.measureText(t).width > max && l) { out.push(l); l = w; } else l = t; }
  if (l) out.push(l);
  return out.slice(0, 3);
}
async function render(canvas, qrCanvas, { title, when, venue, short }) {
  const c = canvas.getContext("2d"); canvas.width = W; canvas.height = H;
  const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, "#064e3b"); g.addColorStop(1, "#022c22");
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  await new Promise((res) => { const i = new Image(); i.onload = () => { c.drawImage(i, W / 2 - 70, 110, 140, 140); res(); }; i.onerror = res; i.src = "/logo/logo-icon.png"; });
  c.textAlign = "center";
  c.fillStyle = "#fbbf24"; c.font = "800 34px system-ui, sans-serif"; c.fillText("PRIVATE SECTOR FEDERATION · RWANDA", W / 2, 310);
  c.fillStyle = "#fff"; c.font = "800 70px system-ui, sans-serif";
  let y = 420; for (const l of lines(c, `How is ${title} going?`, W - 160)) { c.fillText(l, W / 2, y); y += 82; }
  c.fillStyle = "#d1fae5"; c.font = "600 38px system-ui, sans-serif"; c.fillText("Scan and tell us · Tanga igitekerezo", W / 2, y + 10);
  const box = 760, x0 = (W - box) / 2, y0 = Math.max(y + 70, 700);
  c.fillStyle = "#fff"; c.beginPath(); c.roundRect ? c.roundRect(x0, y0, box, box, 40) : c.rect(x0, y0, box, box); c.fill();
  c.imageSmoothingEnabled = false; c.drawImage(qrCanvas, x0 + 40, y0 + 40, box - 80, box - 80);
  let yy = y0 + box + 80;
  c.fillStyle = "#a7f3d0"; c.font = "600 36px system-ui, sans-serif";
  for (const l of [when, venue].filter(Boolean)) { c.fillText(l, W / 2, yy); yy += 52; }
  c.fillStyle = "#fde68a"; c.font = "700 32px ui-monospace, monospace"; c.fillText(short.slice(0, 54), W / 2, Math.min(yy + 24, H - 110));
  c.fillStyle = "#ee7f24"; c.fillRect(0, H - 40, W * 0.62, 40); c.fillStyle = "#1a7a3f"; c.fillRect(W * 0.62, H - 40, W * 0.38, 40);
}

export function ShareKit({ url, title, when, venue, short, slug }) {
  const qr = useRef(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [canShare, setCanShare] = useState(false);
  useEffect(() => {
    try { setCanShare(!!navigator.canShare && navigator.canShare({ files: [new File([""], "x.png", { type: "image/png" })] })); } catch { setCanShare(false); }
  }, []);
  async function blob() {
    const cv = document.createElement("canvas");
    await render(cv, qr.current.querySelector("canvas"), { title, when, venue, short });
    return new Promise((res) => cv.toBlob(res, "image/png"));
  }
  async function download() {
    setBusy(true);
    try { const b = await blob(); const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = `psf-feedback-${slug}.png`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }
    finally { setBusy(false); }
  }
  async function share() {
    setBusy(true);
    try {
      const f = new File([await blob()], `psf-feedback-${slug}.png`, { type: "image/png" });
      await navigator.share({ files: [f], title, text: `${title}: tell us how it is going → ${url}` });
    } catch { /* cancelled */ } finally { setBusy(false); }
  }
  const text = encodeURIComponent(`${title}: tell us how it is going 👉 ${url}`);
  return (
    <div className="fshare">
      <span className="fshare__hidden" ref={qr} aria-hidden="true"><QRCodeCanvas value={url} size={680} level="H" marginSize={1} /></span>
      {canShare && <button type="button" className="fshare__wa" onClick={share} disabled={busy}>Share picture (WhatsApp status…)</button>}
      <button type="button" className="fshare__png" onClick={download} disabled={busy}>{busy ? "…" : "Download picture (PNG)"}</button>
      <a className="fshare__wa" href={`https://wa.me/?text=${text}`} target="_blank" rel="noopener noreferrer">Send link on WhatsApp</a>
      <a className="fshare__ghost" href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`} target="_blank" rel="noopener noreferrer">Facebook</a>
      <a className="fshare__ghost" href={`https://twitter.com/intent/tweet?text=${text}`} target="_blank" rel="noopener noreferrer">X</a>
      <button type="button" className="fshare__ghost" onClick={() => navigator.clipboard?.writeText(url).then(() => { setMsg("Link copied ✓"); setTimeout(() => setMsg(""), 1800); })}>{msg || "Copy link"}</button>
    </div>
  );
}
