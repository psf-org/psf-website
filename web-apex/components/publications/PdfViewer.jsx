"use client";

import { useState } from "react";
import Icon from "@/components/common/Icon";
import "./PdfViewer.css";

export default function PdfViewer({ src, title, allowDownload = true }) {
  const [loaded, setLoaded] = useState(false);

  if (!src) {
    return (
      <div className="pdfv pdfv--empty">
        <Icon name="file" size={40} color="#94a3b8" />
        <p>PDF unavailable.</p>
      </div>
    );
  }

  // #toolbar=0 hides the native download/print bar in most viewers
  const framed = `${src}#toolbar=0&navpanes=0&view=FitH`;

  return (
    <div className="pdfv">
      <div className="pdfv__bar">
        <span className="pdfv__bar-title">
          <Icon name="file" size={16} /> {title || "Document"}
        </span>
        {allowDownload && (
          <a
            className="pdfv__download"
            href={src}
            download
            target="_blank"
            rel="noopener noreferrer"
          >
            <Icon name="download" size={15} /> Download
          </a>
        )}
      </div>

      <div
        className="pdfv__frame-wrap"
        onContextMenu={(e) => e.preventDefault()}
      >
        {!loaded && (
          <div className="pdfv__loading">
            <div className="pdfv__spinner" />
            <span>Loading document…</span>
          </div>
        )}
        <iframe
          className="pdfv__frame"
          src={framed}
          title={title || "PDF document"}
          onLoad={() => setLoaded(true)}
        />
      </div>

      <p className="pdfv__hint">
        Viewing in your browser.{" "}
        {allowDownload
          ? "Use Download to save a copy."
          : "This document is view-only."}
      </p>
    </div>
  );
}
