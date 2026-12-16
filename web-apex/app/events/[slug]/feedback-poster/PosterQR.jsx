"use client";
import { QRCodeSVG } from "qrcode.react";

export default function PosterQR({ url }) {
  return <QRCodeSVG value={url} size={1024} level="H" marginSize={2} style={{ width: "100%", height: "100%" }} />;
}
export function PrintButton() {
  return <button type="button" onClick={() => window.print()}>Print / save as PDF</button>;
};
