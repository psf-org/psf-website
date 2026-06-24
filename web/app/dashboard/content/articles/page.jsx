"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/lib/auth/context";
import { listArticles, listArticleCategories } from "@/lib/articles/api";

const STATUS_VARIANT = {
  draft: "inactive",
  review: "suspended",
  published: "active",
  archived: "inactive",
};

export default function ArticlesListPage() {
  const { accessToken } = useAuth();
  const [data, setData] = useState(null);
  const [categories, setCategories] = useState([]);
  const [error, setError] = useState(null);
  const [filters, setFilters] = useState({
    status: "",
    category_id: "",
    q: "",
  });
  const [page, setPage] = useState(1);

  const load = useCallback(async () => {
    if (!accessToken) return;
    setError(null);
    try {
      const res = await listArticles(accessToken, {
        ...filters,
        page,
        size: 20,
      });
      setData(res);
    } catch (e) {
      setError(e.body?.detail || e.message);
    }
  }, [accessToken, filters, page]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!accessToken) return;
    listArticleCategories(accessToken)
      .then(setCategories)
      .catch(() => {});
  }, [accessToken]);

  function applyFilter(key, value) {
    setPage(1);
    setFilters((f) => ({ ...f, [key]: value }));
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
          <h1 className="psf-page__title">Articles</h1>
          <p className="psf-page__lead">
            News, press releases, and posts for the public site.
          </p>
        </div>
        <Link
          href="/dashboard/content/articles/new"
          className="psf-auth__submit"
          style={{ maxWidth: "200px" }}
        >
          + New article
        </Link>
      </div>

      {error && (
        <div className="psf-auth__alert psf-auth__alert--error" role="alert">
          {error}
        </div>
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
              <option value="review">In review</option>
              <option value="published">Published</option>
              <option value="archived">Archived</option>
            </select>
          </div>
          <div className="psf-profile__field">
            <label className="fabric-label">Category</label>
            <select
              className="fabric-input"
              value={filters.category_id}
              onChange={(e) => applyFilter("category_id", e.target.value)}
            >
              <option value="">All</option>
              {categories.map((c) => (
                <option key={c.category_id} value={c.category_id}>
                  {c.name_en}
                </option>
              ))}
            </select>
          </div>
        </div>

        {data && (
          <>
            <div className="psf-staff__table-wrap">
              <table className="psf-staff__table">
                <thead>
                  <tr>
                    <th>Title</th>
                    <th>Status</th>
                    <th>Category</th>
                    <th>Author</th>
                    <th>Published</th>
                    <th>Updated</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((a) => (
                    <tr key={a.article_id}>
                      <td>
                        <Link
                          href={`/dashboard/content/articles/${a.article_id}`}
                          className="psf-staff__name-link"
                        >
                          {a.title_en}
                        </Link>
                        {a.is_featured && (
                          <span
                            style={{
                              marginLeft: 8,
                              color: "var(--fabric-orange-500)",
                            }}
                          >
                            ★
                          </span>
                        )}
                        <div
                          className="psf-staff__mono"
                          style={{
                            color: "var(--fabric-gray-500)",
                            marginTop: 2,
                          }}
                        >
                          /{a.slug}
                        </div>
                      </td>
                      <td>
                        <span
                          className={`psf-staff__status psf-staff__status--${STATUS_VARIANT[a.status] || "inactive"}`}
                        >
                          {a.status}
                        </span>
                      </td>
                      <td>{a.category_name_en || "—"}</td>
                      <td>
                        {a.author_name_cached || `user_id ${a.author_user_id}`}
                      </td>
                      <td className="psf-page__note">
                        {a.published_at
                          ? new Date(a.published_at).toLocaleDateString()
                          : "—"}
                      </td>
                      <td className="psf-page__note">
                        {new Date(a.updated_at).toLocaleDateString()}
                      </td>
                      <td>
                        <Link
                          href={`/dashboard/content/articles/${a.article_id}`}
                          className="psf-staff__row-action"
                        >
                          Edit
                        </Link>
                      </td>
                    </tr>
                  ))}
                  {data.items.length === 0 && (
                    <tr>
                      <td
                        colSpan={7}
                        style={{
                          textAlign: "center",
                          color: "var(--fabric-gray-500)",
                        }}
                      >
                        No articles match these filters.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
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
