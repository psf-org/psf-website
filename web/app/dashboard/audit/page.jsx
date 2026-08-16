"use client";

import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/lib/auth/context";
import { listAuditLogs, listAuditActions } from "@/lib/audit/api";

export default function AuditLogPage() {
  const { accessToken } = useAuth();
  const [data, setData] = useState(null);
  const [actions, setActions] = useState([]);
  const [error, setError] = useState(null);
  const [filters, setFilters] = useState({
    action_type: "",
    user_id: "",
    date_from: "",
    date_to: "",
  });
  const [page, setPage] = useState(1);
  const [expanded, setExpanded] = useState(null);

  const load = useCallback(async () => {
    if (!accessToken) return;
    setError(null);
    try {
      const res = await listAuditLogs(accessToken, {
        ...filters,
        page,
        size: 25,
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
    listAuditActions(accessToken)
      .then((r) => setActions(r.actions))
      .catch(() => {});
  }, [accessToken]);

  function applyFilter(key, value) {
    setPage(1);
    setFilters((f) => ({ ...f, [key]: value }));
  }

  function toggleRow(logId) {
    setExpanded((e) => (e === logId ? null : logId));
  }

  function formatJson(value) {
    if (value === null || value === undefined) return "—";
    if (typeof value === "string") return value;
    return JSON.stringify(value, null, 2);
  }

  return (
    <div className="psf-page">
      <div className="psf-page__header">
        <h1 className="psf-page__title">Audit Logs</h1>
        <p className="psf-page__lead">
          Every authentication, profile change, staff action, and reference data
          update is recorded here.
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
            <label className="fabric-label">Action</label>
            <select
              className="fabric-input"
              value={filters.action_type}
              onChange={(e) => applyFilter("action_type", e.target.value)}
            >
              <option value="">All actions</option>
              {actions.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
          </div>
          <div className="psf-profile__field">
            <label className="fabric-label">User ID</label>
            <input
              type="number"
              className="fabric-input"
              placeholder="e.g. 3"
              value={filters.user_id}
              onChange={(e) => applyFilter("user_id", e.target.value)}
            />
          </div>
          <div className="psf-profile__field">
            <label className="fabric-label">From date</label>
            <input
              type="date"
              className="fabric-input"
              value={filters.date_from}
              onChange={(e) => applyFilter("date_from", e.target.value)}
            />
          </div>
          <div className="psf-profile__field">
            <label className="fabric-label">To date</label>
            <input
              type="date"
              className="fabric-input"
              value={filters.date_to}
              onChange={(e) => applyFilter("date_to", e.target.value)}
            />
          </div>
        </div>

        {data && (
          <>
            <div className="psf-staff__table-wrap">
              <table className="psf-staff__table">
                <thead>
                  <tr>
                    <th>When</th>
                    <th>Action</th>
                    <th>Actor</th>
                    <th>Entity</th>
                    <th>IP</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((row) => (
                    <RowFragment
                      key={row.log_id}
                      row={row}
                      expanded={expanded === row.log_id}
                      onToggle={() => toggleRow(row.log_id)}
                      formatJson={formatJson}
                    />
                  ))}
                  {data.items.length === 0 && (
                    <tr>
                      <td
                        colSpan={6}
                        style={{
                          textAlign: "center",
                          color: "var(--fabric-gray-500)",
                        }}
                      >
                        No matching entries.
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

function RowFragment({ row, expanded, onToggle, formatJson }) {
  return (
    <>
      <tr style={{ cursor: "pointer" }} onClick={onToggle}>
        <td className="psf-page__note">
          {new Date(row.occurred_at).toLocaleString()}
        </td>
        <td className="psf-staff__mono">{row.action_type}</td>
        <td>
          {row.actor_full_name ||
            row.actor_username ||
            `user_id ${row.user_id || "—"}`}
        </td>
        <td className="psf-staff__mono">
          {row.entity_type}
          {row.entity_id ? `/${row.entity_id}` : ""}
        </td>
        <td className="psf-staff__mono">{row.ip_address || "—"}</td>
        <td className="psf-staff__row-action">{expanded ? "Hide" : "View"}</td>
      </tr>
      {expanded && (
        <tr>
          <td
            colSpan={6}
            style={{
              background: "var(--fabric-gray-50)",
              padding: "var(--fabric-space-4)",
            }}
          >
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: "var(--fabric-space-4)",
              }}
            >
              <div>
                <div className="psf-profile__field-label">Before</div>
                <pre
                  style={{
                    background: "white",
                    padding: "var(--fabric-space-3)",
                    borderRadius: "var(--fabric-radius)",
                    fontSize: "0.75rem",
                    overflow: "auto",
                    maxHeight: "240px",
                    border: "1px solid var(--fabric-gray-200)",
                  }}
                >
                  {formatJson(row.before_state)}
                </pre>
              </div>
              <div>
                <div className="psf-profile__field-label">After</div>
                <pre
                  style={{
                    background: "white",
                    padding: "var(--fabric-space-3)",
                    borderRadius: "var(--fabric-radius)",
                    fontSize: "0.75rem",
                    overflow: "auto",
                    maxHeight: "240px",
                    border: "1px solid var(--fabric-gray-200)",
                  }}
                >
                  {formatJson(row.after_state)}
                </pre>
              </div>
            </div>
            <div
              style={{
                marginTop: "var(--fabric-space-3)",
                fontSize: "0.75rem",
                color: "var(--fabric-gray-500)",
              }}
            >
              User agent: {row.user_agent || "—"} · Session:{" "}
              {row.session_id || "—"} · Log ID: {row.log_id}
            </div>
          </td>
        </tr>
      )}
    </>
  );
}
