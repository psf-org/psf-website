"use client";

import { useRef } from "react";
import { QRCodeSVG } from "qrcode.react";
import Button from "@/components/common/Button";
import Icon from "@/components/common/Icon";

export default function FeedbackQR({ url, size = 200 }) {
  const qrRef = useRef(null);

  function handlePrint() {
    if (typeof window === "undefined") return;
    const printWindow = window.open("", "_blank", "width=460,height=680");
    if (!printWindow) return;

    const qrSvg = qrRef.current?.querySelector("svg")?.outerHTML || "";

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>PSF Feedback QR Code</title>
          <style>
            body { font-family: Inter, -apple-system, system-ui, sans-serif; text-align: center; padding: 40px 24px; background: white; }
            h1 { color: #047857; margin-bottom: 10px; font-size: 24px; }
            p  { color: #475569; margin-bottom: 30px; max-width: 340px; margin-left: auto; margin-right: auto; line-height: 1.5; }
            .qr { display: inline-block; padding: 20px; border: 2px solid #10b981; border-radius: 12px; background: white; }
            .url { margin-top: 20px; font-size: 11px; color: #64748b; word-break: break-all; max-width: 320px; margin-left: auto; margin-right: auto; }
            .brand { margin-top: 40px; font-size: 12px; color: #94a3b8; letter-spacing: 0.1em; text-transform: uppercase; }
          </style>
        </head>
        <body>
          <h1>Share Your Feedback</h1>
          <p>Scan this code to share suggestions, compliments, or concerns with PSF.</p>
          <div class="qr">${qrSvg}</div>
          <div class="url">${url}</div>
          <div class="brand">Private Sector Federation · psf.org.rw</div>
          <script>window.onload = () => { setTimeout(() => window.print(), 200); setTimeout(() => window.close(), 700); };</script>
        </body>
      </html>
    `);
    printWindow.document.close();
  }

  return (
    <div>
      <div ref={qrRef} className="fb-qr-wrap">
        <QRCodeSVG
          value={url}
          size={size}
          level="M"
          fgColor="#0f5132"
          bgColor="#ffffff"
        />
      </div>
      <div className="fb-qr-print">
        <Button
          variant="outline"
          size="sm"
          onClick={handlePrint}
          iconLeft={<Icon name="download" size={14} />}
        >
          Print QR
        </Button>
      </div>
    </div>
  );
}
