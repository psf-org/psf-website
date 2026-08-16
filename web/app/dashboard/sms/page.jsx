"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/lib/auth/context";
import { listSmsCampaigns } from "@/lib/admin/sms/api";

const STATUS_VARIANT = {
  draft: "inactive",
  queued: "suspended",
  sending: "suspended",
  completed: "active",
  failed: "inactive",
  cancelled: "inactive",
};

export default function SmsListPage() {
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
        await listSmsCampaigns(accessToken, { ...filters, page, size: 20 }),
      );
    } catch (e) {
      setError(e.body?.detail || e.message);
    }
  }, [accessToken, filters, page]);

  useEffect(() => {
    load();
  }, [load]);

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
          <h1 className="psf-page__title">SMS Campaigns</h1>
          <p className="psf-page__lead">
            Bulk SMS dispatch with per-recipient tracking. Each campaign records
            who sent it, when, how many credits it consumed, and the RWF cost.
          </p>
        </div>
        <Link
          href="/dashboard/sms/new"
          className="psf-auth__submit"
          style={{ maxWidth: "200px" }}
        >
          + New campaign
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
              placeholder="Campaign name"
              value={filters.q}
              onChange={(e) => {
                setPage(1);
                setFilters((f) => ({ ...f, q: e.target.value }));
              }}
            />
          </div>
          <div className="psf-profile__field">
            <label className="fabric-label">Status</label>
            <select
              className="fabric-input"
              value={filters.status}
              onChange={(e) => {
                setPage(1);
                setFilters((f) => ({ ...f, status: e.target.value }));
              }}
            >
              <option value="">All</option>
              <option value="draft">Draft</option>
              <option value="completed">Completed</option>
              <option value="failed">Failed</option>
            </select>
          </div>
        </div>

        {data && (
          <div className="psf-staff__table-wrap">
            <table className="psf-staff__table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Sender</th>
                  <th style={{ textAlign: "right" }}>Recipients</th>
                  <th style={{ textAlign: "right" }}>Sent / Failed</th>
                  <th style={{ textAlign: "right" }}>Credits</th>
                  <th style={{ textAlign: "right" }}>Cost (RWF)</th>
                  <th>Status</th>
                  <th>Sent at</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((c) => (
                  <tr key={c.campaign_id}>
                    <td>
                      <Link
                        href={`/dashboard/sms/${c.campaign_id}`}
                        className="psf-staff__name-link"
                      >
                        {c.name}
                      </Link>
                      <div
                        className="psf-page__note"
                        style={{ fontSize: "0.75em", marginTop: 2 }}
                      >
                        {c.message_body_preview}
                      </div>
                    </td>
                    <td>{c.sender_name_cached || "—"}</td>
                    <td style={{ textAlign: "right" }}>{c.total_recipients}</td>
                    <td style={{ textAlign: "right" }}>
                      <span style={{ color: "var(--fabric-green-600)" }}>
                        {c.total_sent}
                      </span>
                      {c.total_failed > 0 && (
                        <>
                          {" "}
                          /{" "}
                          <span style={{ color: "var(--fabric-red-600)" }}>
                            {c.total_failed}
                          </span>
                        </>
                      )}
                    </td>
                    <td style={{ textAlign: "right" }}>{c.credits_used}</td>
                    <td style={{ textAlign: "right", fontWeight: 600 }}>
                      {Number(c.cost_estimate_rwf).toLocaleString()}
                    </td>
                    <td>
                      <span
                        className={`psf-staff__status psf-staff__status--${STATUS_VARIANT[c.status]}`}
                      >
                        {c.status}
                      </span>
                    </td>
                    <td
                      className="psf-page__note"
                      style={{ fontSize: "0.85em" }}
                    >
                      {c.sent_at ? new Date(c.sent_at).toLocaleString() : "—"}
                    </td>
                    <td>
                      <Link
                        href={`/dashboard/sms/${c.campaign_id}`}
                        className="psf-staff__row-action"
                      >
                        Open
                      </Link>
                    </td>
                  </tr>
                ))}
                {data.items.length === 0 && (
                  <tr>
                    <td
                      colSpan={9}
                      style={{
                        textAlign: "center",
                        color: "var(--fabric-gray-500)",
                        padding: "var(--fabric-space-6)",
                      }}
                    >
                      No campaigns yet. Click "+ New campaign" to start.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
