"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/lib/auth/context";
import { listInbox } from "@/lib/admin/inbox/api";

const CATEGORY_LABEL = {
  contact: "📧 Contact",
  suggestion: "💡 Suggestion",
  complaint: "⚠️ Complaint",
  testimonial: "⭐ Testimonial",
  ai_query: "🤖 AI Query",
};

const STATUS_VARIANT = {
  new: "suspended",
  in_progress: "active",
  resolved: "inactive",
  spam: "inactive",
};

const SERVICE_CATEGORIES = [
  "exhibitions",
  "trade_mission",
  "advocacy",
  "trainings",
  "health_scheme",
  "networking",
  "membership",
  "other",
  "general",
];

export default function InboxListPage() {
  const { accessToken } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [filters, setFilters] = useState({
    category: "",
    status: "",
    service_category: "",
    is_testimonial: "",
    q: "",
  });
  const [page, setPage] = useState(1);

  const load = useCallback(async () => {
    if (!accessToken) return;
    setError(null);
    const params = { ...filters, page, size: 20 };
    if (params.is_testimonial === "") {
      delete params.is_testimonial;
    } else {
      params.is_testimonial = params.is_testimonial === "true";
    }
    try {
      setData(await listInbox(accessToken, params));
    } catch (e) {
      setError(e.body?.detail || e.message);
    }
  }, [accessToken, filters, page]);

  useEffect(() => {
    load();
  }, [load]);

  function applyFilter(key, value) {
    setPage(1);
    setFilters((f) => ({ ...f, [key]: value }));
  }

  return (
    <div className="psf-page">
      <div className="psf-page__header">
        <h1 className="psf-page__title">
          Inbox
          {data?.unread_count > 0 && (
            <span
              style={{
                marginLeft: 12,
                fontSize: "0.6em",
                background: "var(--fabric-orange-500)",
                color: "white",
                padding: "4px 10px",
                borderRadius: "999px",
              }}
            >
              {data.unread_count} new
            </span>
          )}
        </h1>
        <p className="psf-page__lead">
          Public submissions — contact form, suggestions, complaints,
          testimonials. Approve quality comments as public testimonials for the
          Testimonials page.
        </p>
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
              placeholder="Subject, name, body, email"
              value={filters.q}
              onChange={(e) => applyFilter("q", e.target.value)}
            />
          </div>
          <div className="psf-profile__field">
            <label className="fabric-label">Category</label>
            <select
              className="fabric-input"
              value={filters.category}
              onChange={(e) => applyFilter("category", e.target.value)}
            >
              <option value="">All</option>
              <option value="contact">Contact</option>
              <option value="suggestion">Suggestion</option>
              <option value="complaint">Complaint</option>
              <option value="testimonial">Testimonial</option>
              <option value="ai_query">AI Query</option>
            </select>
          </div>
          <div className="psf-profile__field">
            <label className="fabric-label">Status</label>
            <select
              className="fabric-input"
              value={filters.status}
              onChange={(e) => applyFilter("status", e.target.value)}
            >
              <option value="">All</option>
              <option value="new">New</option>
              <option value="in_progress">In progress</option>
              <option value="resolved">Resolved</option>
              <option value="spam">Spam</option>
            </select>
          </div>
          <div className="psf-profile__field">
            <label className="fabric-label">Service area</label>
            <select
              className="fabric-input"
              value={filters.service_category}
              onChange={(e) => applyFilter("service_category", e.target.value)}
            >
              <option value="">All</option>
              {SERVICE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c.replace(/_/g, " ")}
                </option>
              ))}
            </select>
          </div>
          <div className="psf-profile__field">
            <label className="fabric-label">Testimonial flag</label>
            <select
              className="fabric-input"
              value={filters.is_testimonial}
              onChange={(e) => applyFilter("is_testimonial", e.target.value)}
            >
              <option value="">All</option>
              <option value="true">Approved testimonials only</option>
              <option value="false">Not testimonials</option>
            </select>
          </div>
        </div>

        {data && data.items.length === 0 && (
          <p
            className="psf-page__note"
            style={{ textAlign: "center", padding: "var(--fabric-space-6)" }}
          >
            No messages match these filters.
          </p>
        )}

        {data && data.items.length > 0 && (
          <div className="psf-staff__table-wrap">
            <table className="psf-staff__table">
              <thead>
                <tr>
                  <th>Submitter</th>
                  <th>Subject / Preview</th>
                  <th>Category</th>
                  <th>Service</th>
                  <th>Status</th>
                  <th>Submitted</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((m) => (
                  <tr
                    key={m.message_id}
                    style={{
                      background:
                        m.status === "new"
                          ? "var(--fabric-green-50)"
                          : undefined,
                    }}
                  >
                    <td>
                      <Link
                        href={`/dashboard/inbox/${m.message_id}`}
                        className="psf-staff__name-link"
                      >
                        {m.submitter_name}
                      </Link>
                      <div
                        className="psf-staff__mono"
                        style={{
                          color: "var(--fabric-gray-500)",
                          fontSize: "0.75em",
                          marginTop: 2,
                        }}
                      >
                        {m.submitter_email || m.submitter_phone}
                        {m.submitter_organization && (
                          <> · {m.submitter_organization}</>
                        )}
                      </div>
                    </td>
                    <td>
                      <div style={{ fontWeight: 600 }}>
                        {m.subject || (
                          <em style={{ color: "var(--fabric-gray-400)" }}>
                            (no subject)
                          </em>
                        )}
                      </div>
                      <div
                        style={{
                          color: "var(--fabric-gray-600)",
                          fontSize: "0.85em",
                          marginTop: 2,
                        }}
                      >
                        {m.body_preview}
                      </div>
                      {m.is_testimonial_approved && (
                        <div
                          style={{
                            marginTop: 4,
                            color: "var(--fabric-orange-600)",
                            fontSize: "0.75em",
                            fontWeight: 600,
                          }}
                        >
                          ⭐ Approved testimonial
                        </div>
                      )}
                    </td>
                    <td style={{ fontSize: "0.85em" }}>
                      {CATEGORY_LABEL[m.category] || m.category}
                    </td>
                    <td
                      style={{
                        fontSize: "0.85em",
                        color: "var(--fabric-gray-600)",
                      }}
                    >
                      {m.service_category
                        ? m.service_category.replace(/_/g, " ")
                        : "—"}
                    </td>
                    <td>
                      <span
                        className={`psf-staff__status psf-staff__status--${STATUS_VARIANT[m.status]}`}
                      >
                        {m.status.replace("_", " ")}
                      </span>
                    </td>
                    <td
                      className="psf-page__note"
                      style={{ fontSize: "0.85em" }}
                    >
                      {new Date(m.submitted_at).toLocaleString()}
                    </td>
                    <td>
                      <Link
                        href={`/dashboard/inbox/${m.message_id}`}
                        className="psf-staff__row-action"
                      >
                        Open
                      </Link>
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
              {data.total} total · {data.unread_count} unread · page {data.page}{" "}
              of {data.pages || 1}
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
