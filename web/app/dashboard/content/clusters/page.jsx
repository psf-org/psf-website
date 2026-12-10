"use client";
// Step 16 (GUIDE-026): the 5 PSF clusters, same card for each. Edit only (no "new cluster": PSF has exactly 5).
// Heads follow the staff accounts ("Head of … Cluster" position); opening this page refreshes them.
import Link from "next/link";
import { useEffect, useState } from "react";
import { useApi } from "@/lib/api";
import "./clusters-admin.css";

const ICON = { AGRI: "🌾", INDUSTRY: "🏭", SERVICE: "💼", TRADE: "🛒", SPECIALIZED: "✨" };
const PUBLIC_SITE = process.env.NEXT_PUBLIC_PUBLIC_SITE_URL || "https://psf.org.rw";

export default function ClustersPage() {
  const api = useApi();
  const [rows, setRows] = useState(null);
  const [error, setError] = useState(null);
  useEffect(() => { api("/api/v1/content/cluster-pages").then(setRows).catch((e) => setError(e.message)); }, [api]);

  return (
    <div className="psf-page">
      <div className="psf-page__header">
        <h1 className="psf-page__title">Clusters</h1>
        <p className="psf-page__lead">The five PSF clusters. Edit the text, the cluster website and former heads. The current head comes from Staff (position &ldquo;Head of … Cluster&rdquo;).</p>
      </div>
      {error && <div className="psf-auth__alert psf-auth__alert--error">{error}</div>}
      {!rows && !error && <p>Loading…</p>}
      <div className="cla-grid">
        {(rows || []).map((c) => (
          <article key={c.cluster_id} className="cla-card" style={{ "--accent": c.accent || "#1a7a3f" }}>
            <div className="cla-card__cover">
              {c.cover ? <img loading="lazy" decoding="async" src={c.cover} alt="" /> : <span className="cla-card__icon">{ICON[c.code] || "📊"}</span>}
            </div>
            <div className="cla-card__body">
              <h2>{c.name}</h2>
              <p className="cla-card__tag">{c.tagline || <i>No tagline yet</i>}</p>
              <dl className="cla-card__facts">
                <div><dt>Head</dt><dd>{c.head ? <>{c.head.name} <small>since {c.head.term_start?.slice(0, 7)}</small></> : <span className="cla-warn">nobody holds the position</span>}</dd></div>
                <div><dt>Page text</dt><dd>{c.has_content ? "written" : <span className="cla-warn">missing</span>}</dd></div>
                <div><dt>Website</dt><dd>{c.website_url ? <a href={c.website_url} target="_blank" rel="noreferrer">{c.website_url.replace(/^https?:\/\//, "")}</a> : "none"}</dd></div>
              </dl>
            </div>
            <div className="cla-card__acts">
              <Link className="fabric-button" href={`/dashboard/content/clusters/${c.cluster_id}`}>Edit</Link>
              <a className="fabric-button fabric-button--ghost" href={`${PUBLIC_SITE}/clusters/${c.slug}`} target="_blank" rel="noreferrer">View ↗</a>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
