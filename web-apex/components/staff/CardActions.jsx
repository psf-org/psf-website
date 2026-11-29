"use client";

import { useState } from "react";
import { QRCodeSVG } from "qrcode.react";

function vcard(c, url) {
  const esc = (v) => String(v || "").replace(/[,;\\]/g, (m) => `\\${m}`).replace(/\n/g, "\\n");
  return ["BEGIN:VCARD", "VERSION:3.0", `FN:${esc(c.full_name)}`, `ORG:Private Sector Federation (PSF)${c.department ? `;${esc(c.department)}` : ""}`,
    `TITLE:${esc(c.headline || c.position)}`, c.phone && `TEL;TYPE=WORK,VOICE:${c.phone}`, c.email && `EMAIL;TYPE=WORK:${c.email}`,
    c.website_url && `URL:${c.website_url}`, `URL;TYPE=PSF:${url}`, "END:VCARD"].filter(Boolean).join("\r\n");
}

export default function CardActions({ card, url }) {
  const [msg, setMsg] = useState("");
  const save = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([vcard(card, url)], { type: "text/vcard" }));
    a.download = `${card.slug}.vcf`;
    a.click();
    URL.revokeObjectURL(a.href);
  };
  const share = async () => {
    try {
      if (navigator.share) await navigator.share({ title: `${card.full_name} — PSF`, url });
      else {
        await navigator.clipboard.writeText(url);
        setMsg("Link copied");
      }
    } catch {}
  };
  return (
    <div className="scard__actions">
      <button type="button" className="scard__btn scard__btn--main" onClick={save}>Save contact</button>
      {card.whatsapp && <a className="scard__btn" href={`https://wa.me/${card.whatsapp.replace(/\D/g, "")}`} target="_blank" rel="noopener noreferrer">WhatsApp</a>}
      <button type="button" className="scard__btn" onClick={share}>{msg || "Share"}</button>
      <div className="scard__qr"><QRCodeSVG value={url} size={112} fgColor="#0e5128" level="M" /><span>Scan to open this card</span></div>
    </div>
  );
}
