"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/lib/auth/context";
import { listNewsletters } from "@/lib/newsletters/api";

const STATUS_VARIANT = {
  draft: "inactive",
  published: "active",
  archived: "inactive",
};

export default function NewslettersListPage() {
  const { accessToken } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [filters, setFilters] = useState({ status: "", q: "" });
  const [page, setPage] = useState(1);

  const load = useCallback(async () => {
    if (!accessToken) return;
    setError(null);
    try {
      setData(
        await listNewsletters(accessToken, { ...filters, page, size: 20 }),
      );
    } catch (e) {
      setError(e.body?.detail || e.message);
    }
  }, [accessToken, filters, page]);

  useEffect(() => {
    load();
  }, [load]);

  function applyFilter(k, v) {
    setPage(1);
    setFilters((f) => ({ ...f, [k]: v }));
  }

  return (
    <div className="psf-page">
      <div
        className="psf-page__header"
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: "var(--fabric-space-3)",
        }}
      >
        <div>
          <h1 className="psf-page__title">Newsletters</h1>
          <p className="psf-page__lead">
            Monthly PDF documents for the public site.
          </p>
        </div>
        <Link
          href="/dashboard/content/newsletters/new"
          className="psf-auth__submit"
          style={{ maxWidth: "220px" }}
        >
          + New newsletter
        </Link>
      </div>

      {error && (
        <div className="psf-auth__alert psf-auth__alert--error">{error}</div>
      )}

      <section className="psf-profile__section">
        <div
          className="psf-profile__grid"
          style={{ marginBottom: "var(--fabric-space-3)" }}
        >
          <div className="psf-profile__field">
            <label className="fabric-label">Search</label>
            <input
              className="fabric-input"
              type="search"
              placeholder="Title or slug"
              value={filters.q}
              onChange={(e) => applyFilter("q", e.target.value)}
            />
          </div>
          <div className="psf-profile__field">
            <label className="fabric-label">Status</label>
            <select
              className="fabric-input"
              value={filters.status}
              onChange={(e) => applyFilter("status", e.target.value)}
            >
              <option value="">All</option>
              <option value="draft">Draft</option>
              <option value="published">Published</option>
              <option value="archived">Archived</option>
            </select>
          </div>
        </div>

        {data && (
          <>
            <div className="psf-newsletter-grid">
              {data.items.map((n) => (
                <Link
                  key={n.newsletter_id}
                  href={`/dashboard/content/newsletters/${n.newsletter_id}`}
                  className="psf-newsletter-card"
                >
                  <div className="psf-newsletter-card__thumb">
                    {n.thumbnail_path ? (
                      <img src={n.thumbnail_path} alt="" />
                    ) : (
                      <div className="psf-newsletter-card__thumb-placeholder">
                        📰
                      </div>
                    )}
                    <span
                      className={`psf-newsletter-card__status psf-staff__status--${STATUS_VARIANT[n.status]}`}
                    >
                      {n.status}
                    </span>
                  </div>
                  <div className="psf-newsletter-card__body">
                    <div className="psf-newsletter-card__month">
                      {new Date(n.publication_month).toLocaleDateString(
                        "en-US",
                        { year: "numeric", month: "long" },
                      )}
                    </div>
                    <div className="psf-newsletter-card__title">
                      {n.title_en}
                    </div>
                    <div className="psf-newsletter-card__meta">
                      {n.is_featured && (
                        <span className="psf-newsletter-card__featured">
                          ★ Featured
                        </span>
                      )}
                      <span>{n.download_count} downloads</span>
                    </div>
                  </div>
                </Link>
              ))}
              {data.items.length === 0 && (
                <p
                  className="psf-page__note"
                  style={{ gridColumn: "1 / -1", textAlign: "center" }}
                >
                  No newsletters yet.
                </p>
              )}
            </div>

            <div className="psf-staff__paginate">
              <span className="psf-page__note">
                {data.total} total · page {data.page} of {data.pages || 1}
              </span>
              <div style={{ display: "flex", gap: "var(--fabric-space-2)" }}>
                <button
                  type="button"
                  className="fabric-button fabric-button--ghost"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page <= 1}
                >
                  Previous
                </button>
                <button
                  type="button"
                  className="fabric-button fabric-button--ghost"
                  onClick={() => setPage((p) => p + 1)}
                  disabled={page >= (data.pages || 1)}
                >
                  Next
                </button>
              </div>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
