"use client";

import { useEffect, useState, useCallback } from "react";
import { useAuth } from "@/lib/auth/context";

export default function AiInquiriesPage() {
  const { accessToken } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [page, setPage] = useState(1);

  const load = useCallback(async () => {
    if (!accessToken) return;
    try {
      const r = await fetch(`/api/v1/admin/ai-inquiries?page=${page}&size=30`, {
        headers: { Authorization: `Bearer ${accessToken}` },
        credentials: "include",
      });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      setData(await r.json());
    } catch (e) {
      setError(e.message);
    }
  }, [accessToken, page]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="psf-page">
      <div className="psf-page__header">
        <h1 className="psf-page__title">AI Inquiries</h1>
        <p className="psf-page__lead">
          Questions visitors asked via the "Ask AI" popup. These feed the
          upcoming PSF assistant — for now, review and follow up manually.
        </p>
      </div>

      {error && (
        <div className="psf-auth__alert psf-auth__alert--error">{error}</div>
      )}

      <section className="psf-profile__section">
        {data && data.items.length === 0 && (
          <p
            className="psf-page__note"
            style={{ textAlign: "center", padding: "var(--fabric-space-6)" }}
          >
            No questions yet.
          </p>
        )}

        {data && data.items.length > 0 && (
          <div className="psf-staff__table-wrap">
            <table className="psf-staff__table">
              <thead>
                <tr>
                  <th>Question</th>
                  <th>From page</th>
                  <th>Email</th>
                  <th>Lang</th>
                  <th>When</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((q) => (
                  <tr key={q.inquiry_id}>
                    <td style={{ maxWidth: 420, whiteSpace: "pre-wrap" }}>
                      {q.question}
                    </td>
                    <td
                      className="psf-staff__mono"
                      style={{ fontSize: "0.8em" }}
                    >
                      {q.context_url ? new URL(q.context_url).pathname : "—"}
                    </td>
                    <td>{q.submitter_email || "—"}</td>
                    <td>{q.language}</td>
                    <td
                      className="psf-page__note"
                      style={{ fontSize: "0.85em" }}
                    >
                      {q.created_at
                        ? new Date(q.created_at).toLocaleString()
                        : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {data && (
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
        )}
      </section>
    </div>
  );
}
