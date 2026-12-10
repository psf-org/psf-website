"use client";
import { QRCodeSVG } from "qrcode.react";

/** GUIDE-029: small QR code to the event's registration form (print it on posters, show it on screens). */
export default function RegisterQR({ url, size = 112, label = "Scan to register" }) {
  return (
    <a href={url} className="reg-qr" title={label} style={{ display: "inline-flex", flexDirection: "column", alignItems: "center", gap: 6, textDecoration: "none" }}>
      <span style={{ background: "white", padding: 8, borderRadius: 10, border: "1px solid var(--psf-ink-100)", lineHeight: 0 }}>
        <QRCodeSVG value={url} size={size} level="M" />
      </span>
      <small style={{ color: "var(--psf-ink-500)", fontSize: 12 }}>{label}</small>
    </a>
  );
}
