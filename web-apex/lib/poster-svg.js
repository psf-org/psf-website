// Shared poster renderer. Identical copies live in web/lib and web-apex/lib; change both together.
export const POSTER_W = 1080;
export const POSTER_H = 1350;

export const THEMES = {
  green: { bg1: "#1a7a3f", bg2: "#0e5128", ink: "#ffffff", soft: "rgba(255,255,255,0.78)", accent: "#ee7f24", panel: "#ffffff", panelInk: "#10251a" },
  deep: { bg1: "#0e5128", bg2: "#06321a", ink: "#ffffff", soft: "rgba(255,255,255,0.75)", accent: "#ee7f24", panel: "#f3f8f4", panelInk: "#0e5128" },
  orange: { bg1: "#ee7f24", bg2: "#b45a12", ink: "#ffffff", soft: "rgba(255,255,255,0.82)", accent: "#0e5128", panel: "#ffffff", panelInk: "#7a3b08" },
  night: { bg1: "#0b2a3d", bg2: "#061823", ink: "#ffffff", soft: "rgba(255,255,255,0.75)", accent: "#ee7f24", panel: "#ffffff", panelInk: "#0b2a3d" },
  sand: { bg1: "#fbf3e7", bg2: "#f3e2c8", ink: "#10251a", soft: "rgba(16,37,26,0.72)", accent: "#1a7a3f", panel: "#0e5128", panelInk: "#ffffff" },
};

const esc = (s = "") => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const FONT = "Inter, 'Segoe UI', Roboto, Arial, sans-serif";
const DISPLAY = "'Bricolage Grotesque', Inter, 'Segoe UI', Arial, sans-serif";

function wrap(text, maxChars, maxLines) {
  const words = String(text || "").split(/\s+/).filter(Boolean);
  const lines = [];
  let cur = "";
  for (const w of words) {
    if ((cur + " " + w).trim().length > maxChars && cur) {
      lines.push(cur);
      cur = w;
    } else cur = (cur + " " + w).trim();
  }
  if (cur) lines.push(cur);
  if (lines.length > maxLines) {
    const kept = lines.slice(0, maxLines);
    kept[maxLines - 1] = `${kept[maxLines - 1].replace(/[,.;:]?$/, "")}…`;
    return kept;
  }
  return lines;
}

function tspans(lines, x, y, lh) {
  return lines.map((l, i) => `<tspan x="${x}" y="${y + i * lh}">${esc(l)}</tspan>`).join("");
}

function infoRows(p, w) {
  return [["WHEN", p.date_text], ["WHERE", p.venue], ["CONTACT", p.contact_text]]
    .filter(([, v]) => v).map(([label, value]) => ({ label, lines: wrap(value, Math.floor(w / 21), 2) }));
}

function infoHeight(rows) {
  return rows.reduce((h, r) => h + 46 + r.lines.length * 42 + 26, 0);
}

function infoBlock(p, t, x, y, w, ink) {
  let top = y;
  return infoRows(p, w).map((r) => {
    const out = `<text x="${x}" y="${top}" font-family="${FONT}" font-size="22" font-weight="700" letter-spacing="3" fill="${t.accent}">${r.label}</text>`
      + `<text font-family="${FONT}" font-size="36" font-weight="700" fill="${ink}">${tspans(r.lines, x, top + 46, 42)}</text>`;
    top += 46 + r.lines.length * 42 + 26;
    return out;
  }).join("");
}

function watermarkLayer(ink) {
  let s = "";
  for (let r = 0; r < 9; r += 1) for (let c = 0; c < 4; c += 1) {
    s += `<text x="${c * 340 - 80 + (r % 2) * 170}" y="${r * 170 + 120}" font-family="${FONT}" font-size="30" font-weight="800" fill="${ink}" fill-opacity="0.07" transform="rotate(-28 ${c * 340} ${r * 170})">psf.org.rw</text>`;
  }
  return `<g aria-hidden="true">${s}</g>`;
}

function footer(t, logo, dark) {
  const ink = dark ? "#ffffff" : "#10251a";
  return `<rect x="0" y="${POSTER_H - 120}" width="${POSTER_W}" height="120" fill="${dark ? "rgba(0,0,0,0.22)" : "rgba(14,81,40,0.08)"}"/>`
    + (logo ? `<rect x="64" y="${POSTER_H - 96}" width="72" height="72" rx="16" fill="#fff"/><image href="${logo}" x="72" y="${POSTER_H - 88}" width="56" height="56"/>` : "")
    + `<text x="${logo ? 156 : 64}" y="${POSTER_H - 66}" font-family="${FONT}" font-size="26" font-weight="800" fill="${ink}">Private Sector Federation</text>`
    + `<text x="${logo ? 156 : 64}" y="${POSTER_H - 32}" font-family="${FONT}" font-size="22" fill="${ink}" fill-opacity="0.75">Rwanda · psf.org.rw</text>`
    + `<text x="${POSTER_W - 64}" y="${POSTER_H - 46}" text-anchor="end" font-family="${FONT}" font-size="20" fill="${ink}" fill-opacity="0.7">© PSF ${new Date().getFullYear()}</text>`;
}

export function posterSvg(p, { logo = null, image = null, watermark = false } = {}) {
  const t = THEMES[p.theme] || THEMES.green;
  const dark = p.theme !== "sand";
  const layout = p.layout || "bold";
  const title = wrap(p.title, layout === "split" ? 18 : 16, 3);
  const sub = wrap(p.subtitle, 40, 3);
  let body = "";
  const defs = `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${t.bg1}"/><stop offset="1" stop-color="${t.bg2}"/></linearGradient>`
    + `<radialGradient id="glow" cx="0.85" cy="0.1" r="0.6"><stop offset="0" stop-color="${t.accent}" stop-opacity="0.45"/><stop offset="1" stop-color="${t.accent}" stop-opacity="0"/></radialGradient>`
    + `<clipPath id="img"><rect x="0" y="0" width="${POSTER_W}" height="720"/></clipPath><clipPath id="circ"><circle cx="840" cy="300" r="190"/></clipPath></defs>`;

  if (layout === "split") {
    body += `<rect width="${POSTER_W}" height="${POSTER_H}" fill="${t.panel}"/>`;
    body += image ? `<image href="${image}" x="0" y="0" width="${POSTER_W}" height="720" preserveAspectRatio="xMidYMid slice" clip-path="url(#img)"/>`
      : `<rect width="${POSTER_W}" height="720" fill="url(#g)"/><rect width="${POSTER_W}" height="720" fill="url(#glow)"/>`;
    body += `<rect x="0" y="560" width="${POSTER_W}" height="160" fill="url(#g)" opacity="0.0"/>`;
    if (p.kicker) body += `<rect x="64" y="64" rx="26" height="52" width="${Math.min(900, 40 + p.kicker.length * 16)}" fill="${t.accent}"/><text x="86" y="99" font-family="${FONT}" font-size="24" font-weight="800" letter-spacing="2" fill="#fff">${esc(p.kicker.toUpperCase())}</text>`;
    body += `<rect x="0" y="716" width="${POSTER_W}" height="10" fill="${t.accent}"/>`;
    body += `<text font-family="${DISPLAY}" font-size="78" font-weight="800" fill="${t.panelInk}">${tspans(title, 64, 830, 84)}</text>`;
    const y2 = 830 + title.length * 84;
    body += `<text font-family="${FONT}" font-size="30" fill="${t.panelInk}" fill-opacity="0.75">${tspans(sub.slice(0, 2), 64, y2, 40)}</text>`;
    const info = [p.date_text, p.venue].filter(Boolean).join("  ·  ");
    if (info) body += `<text x="64" y="${Math.min(y2 + 100, 1170)}" font-family="${FONT}" font-size="32" font-weight="800" fill="${t.accent === "#0e5128" ? "#0e5128" : t.accent}">${esc(info.slice(0, 60))}</text>`;
    body += footer(t, logo, false);
  } else if (layout === "minimal") {
    body += `<rect width="${POSTER_W}" height="${POSTER_H}" fill="${dark ? "#ffffff" : t.bg1}"/>`;
    body += `<rect x="0" y="0" width="24" height="${POSTER_H}" fill="${t.bg1 === "#fbf3e7" ? "#1a7a3f" : t.bg1}"/><rect x="24" y="0" width="10" height="${POSTER_H}" fill="${t.accent}"/>`;
    const ink = "#10251a";
    if (p.kicker) body += `<text x="100" y="170" font-family="${FONT}" font-size="26" font-weight="800" letter-spacing="4" fill="${t.accent === "#0e5128" ? "#0e5128" : t.accent}">${esc(p.kicker.toUpperCase())}</text>`;
    body += `<text font-family="${DISPLAY}" font-size="96" font-weight="800" fill="${ink}">${tspans(title, 100, 290, 102)}</text>`;
    const y2 = 290 + title.length * 102 + 10;
    body += `<text font-family="${FONT}" font-size="34" fill="${ink}" fill-opacity="0.7">${tspans(sub, 100, y2, 46)}</text>`;
    body += infoBlock(p, t, 100, Math.max(y2 + sub.length * 46 + 80, 760), 880, ink);
    if (image) body += `<image href="${image}" x="700" y="60" width="320" height="320" preserveAspectRatio="xMidYMid slice" opacity="0.95"/>`;
    body += footer(t, logo, false);
  } else {
    body += `<rect width="${POSTER_W}" height="${POSTER_H}" fill="url(#g)"/><rect width="${POSTER_W}" height="${POSTER_H}" fill="url(#glow)"/>`;
    body += `<circle cx="1000" cy="1180" r="260" fill="${t.ink}" fill-opacity="0.05"/><circle cx="120" cy="80" r="160" fill="${t.ink}" fill-opacity="0.05"/>`;
    if (image) body += `<circle cx="840" cy="300" r="200" fill="${t.accent}"/><image href="${image}" x="650" y="110" width="380" height="380" preserveAspectRatio="xMidYMid slice" clip-path="url(#circ)"/>`;
    if (p.kicker) body += `<rect x="64" y="96" rx="26" height="52" width="${Math.min(560, 40 + p.kicker.length * 16)}" fill="${t.accent}"/><text x="86" y="131" font-family="${FONT}" font-size="24" font-weight="800" letter-spacing="2" fill="#fff">${esc(p.kicker.toUpperCase())}</text>`;
    const tl = wrap(p.title, image ? 12 : 16, 4);
    body += `<text font-family="${DISPLAY}" font-size="${image ? 84 : 100}" font-weight="800" fill="${t.ink}">${tspans(tl, 64, 300, image ? 92 : 108)}</text>`;
    const y2 = 300 + tl.length * (image ? 92 : 108) + 20;
    body += `<text font-family="${FONT}" font-size="34" fill="${t.soft}">${tspans(sub, 64, Math.max(y2, image ? 560 : 0), 46)}</text>`;
    const ctaTop = p.cta_text ? POSTER_H - 230 : POSTER_H - 150;
    const rows = infoRows(p, 900);
    const infoTop = Math.min(Math.max(y2 + sub.length * 46 + 90, 760), ctaTop - infoHeight(rows) + 20);
    body += infoBlock(p, t, 64, Math.max(infoTop, y2 + sub.length * 46 + 40), 900, t.ink);
    if (p.cta_text) body += `<rect x="64" y="${POSTER_H - 230}" rx="34" height="68" width="${Math.min(700, 80 + p.cta_text.length * 19)}" fill="${t.accent}"/><text x="104" y="${POSTER_H - 186}" font-family="${FONT}" font-size="30" font-weight="800" fill="#fff">${esc(p.cta_text)}</text>`;
    body += footer(t, logo, dark);
  }
  const wm = watermark ? watermarkLayer(dark && layout === "bold" ? "#ffffff" : "#0e5128") : "";
  const uid = Math.random().toString(36).slice(2, 8);
  const scoped = `${defs}${body}`.replace(/id="(g|glow|img|circ)"/g, `id="$1-${uid}"`).replace(/url\(#(g|glow|img|circ)\)/g, `url(#$1-${uid})`);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${POSTER_W} ${POSTER_H}" width="${POSTER_W}" height="${POSTER_H}">${scoped}${wm}</svg>`;
}

async function toDataUrl(src) {
  if (!src) return null;
  if (src.startsWith("data:")) return src;
  const res = await fetch(src, { credentials: "same-origin" });
  if (!res.ok) return null;
  const blob = await res.blob();
  return new Promise((resolve) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = () => resolve(null);
    r.readAsDataURL(blob);
  });
}

export async function posterAssets(p, logoSrc = "/logo/logo-icon.png") {
  const [logo, image] = await Promise.all([toDataUrl(logoSrc), toDataUrl(p.image_path)]);
  return { logo, image };
}

export async function downloadPoster(p, { logoSrc, filename } = {}) {
  const assets = await posterAssets(p, logoSrc);
  const svg = posterSvg(p, { ...assets, watermark: true });
  const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml;charset=utf-8" }));
  try {
    const img = await new Promise((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = reject;
      i.src = url;
    });
    const canvas = document.createElement("canvas");
    canvas.width = POSTER_W;
    canvas.height = POSTER_H;
    canvas.getContext("2d").drawImage(img, 0, 0);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = filename || `${p.slug || "psf-poster"}-psf.org.rw.png`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  } finally {
    URL.revokeObjectURL(url);
  }
}
