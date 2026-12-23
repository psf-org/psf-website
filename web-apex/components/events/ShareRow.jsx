"use client";
import { useState } from "react";

// GUIDE-031-Fix2: share an event in one tap (WhatsApp first: that is where Rwandan businesses talk).
export default function ShareRow({ url, title }) {
  const [copied, setCopied] = useState(false);
  const u = encodeURIComponent(url), t = encodeURIComponent(title);
  const links = [
    ["WhatsApp", `https://wa.me/?text=${t}%20${u}`],
    ["X", `https://twitter.com/intent/tweet?text=${t}&url=${u}`],
    ["Facebook", `https://www.facebook.com/sharer/sharer.php?u=${u}`],
    ["LinkedIn", `https://www.linkedin.com/sharing/share-offsite/?url=${u}`],
  ];
  return (
    <div className="evshare">
      {links.map(([n, href]) => <a key={n} href={href} target="_blank" rel="noopener noreferrer">{n}</a>)}
      <button type="button" onClick={() => { navigator.clipboard?.writeText(url).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1800); }); }}>
        {copied ? "Copied ✓" : "Copy link"}
      </button>
    </div>
  );
}
