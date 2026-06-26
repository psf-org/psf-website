"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth/context";
import {
  getSmsCampaign,
  sendSmsCampaign,
  deleteSmsCampaign,
} from "@/lib/admin/sms/api";

const STATUS_VARIANT = {
  draft: "inactive",
  queued: "suspended",
  sending: "suspended",
  completed: "active",
  failed: "inactive",
  cancelled: "inactive",
};

const RECIPIENT_STATUS_COLOR = {
  queued: { bg: "var(--fabric-gray-100)", fg: "var(--fabric-gray-700)" },
  sending: { bg: "var(--fabric-orange-50)", fg: "var(--fabric-orange-700)" },
  sent: { bg: "var(--fabric-green-50)", fg: "var(--fabric-green-700)" },
  delivered: { bg: "var(--fabric-green-100)", fg: "var(--fabric-green-800)" },
  failed: { bg: "var(--fabric-red-50)", fg: "var(--fabric-red-700)" },
  invalid_phone: { bg: "var(--fabric-red-50)", fg: "var(--fabric-red-700)" },
};

export default function SmsCampaignDetailPage() {
  const { campaign_id } = useParams();
  const router = useRouter();
  const { accessToken } = useAuth();

  const [c, setC] = useState(null);
  const [error, setError] = useState(null);
  const [sending, setSending] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [filterStatus, setFilterStatus] = useState("");

  const load = useCallback(async () => {
    if (!accessToken) return;
    try {
      setC(await getSmsCampaign(accessToken, campaign_id));
    } catch (e) {
      setError(e.body?.detail || e.message);
    }
  }, [accessToken, campaign_id]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleSend(label) {
    if (
      !confirm(
        `${label}? Estimated ${c.total_recipients - c.total_sent - c.total_failed} pending messages will be dispatched.`,
      )
    )
      return;
    setSending(true);
    setError(null);
    try {
      setC(await sendSmsCampaign(accessToken, campaign_id));
    } catch (e) {
      setError(e.body?.detail || e.message);
    } finally {
      setSending(false);
    }
  }

  async function handleDelete() {
    if (
      !confirm(
        "Permanently delete this draft? Recipients list will be removed too.",
      )
    )
      return;
    setDeleting(true);
    try {
      await deleteSmsCampaign(accessToken, campaign_id);
      router.push("/dashboard/sms");
    } catch (e) {
      setError(e.body?.detail || e.message);
      setDeleting(false);
    }
  }

  if (!c)
    return (
      <div className="psf-page">
        <p>Loading campaign…</p>
      </div>
    );

  // Status breakdown
  const counts = {
    queued: 0,
    sending: 0,
    sent: 0,
    delivered: 0,
    failed: 0,
    invalid_phone: 0,
  };
  for (const r of c.recipients) counts[r.status] = (counts[r.status] || 0) + 1;

  const filteredRecipients = filterStatus
    ? c.recipients.filter((r) => r.status === filterStatus)
    : c.recipients;

  const hasFailedOrQueued = counts.failed > 0 || counts.queued > 0;

  return (
    <div className="psf-page">
      <div className="psf-page__header">
        <h1 className="psf-page__title">{c.name}</h1>
        <p className="psf-page__lead">
          <span
            className={`psf-staff__status psf-staff__status--${STATUS_VARIANT[c.status]}`}
          >
            {c.status}
          </span>
          {" · "}sent by{" "}
          <strong>
            {c.sender_name_cached || `user_id ${c.sender_user_id}`}
          </strong>
          {c.sent_at && <> · {new Date(c.sent_at).toLocaleString()}</>}
        </p>
      </div>

      {error && (
        <div className="psf-auth__alert psf-auth__alert--error">{error}</div>
      )}

      {/* MESSAGE */}
      <section className="psf-profile__section">
        <h2 className="psf-profile__section-title">Message</h2>
        <div
          style={{
            background: "var(--fabric-gray-50)",
            padding: "var(--fabric-space-4)",
            borderRadius: "var(--fabric-radius)",
            whiteSpace: "pre-wrap",
            fontFamily: "var(--fabric-font-sans)",
            border: "1px solid var(--fabric-gray-200)",
          }}
        >
          {c.message_body}
        </div>
        <div
          className="psf-page__note"
          style={{ marginTop: "var(--fabric-space-2)" }}
        >
          {c.message_body.length} chars · {c.segment_count} segment(s)
        </div>
      </section>

      {/* AGGREGATES */}
      <section className="psf-profile__section">
        <h2 className="psf-profile__section-title">Summary</h2>
        <div className="psf-profile__grid">
          <div className="psf-profile__field">
            <div className="psf-page__note" style={{ fontSize: "0.75em" }}>
              TOTAL RECIPIENTS
            </div>
            <div style={{ fontSize: "1.4em", fontWeight: 700 }}>
              {c.total_recipients}
            </div>
          </div>
          <div className="psf-profile__field">
            <div className="psf-page__note" style={{ fontSize: "0.75em" }}>
              SENT
            </div>
            <div
              style={{
                fontSize: "1.4em",
                fontWeight: 700,
                color: "var(--fabric-green-700)",
              }}
            >
              {c.total_sent}
            </div>
          </div>
          <div className="psf-profile__field">
            <div className="psf-page__note" style={{ fontSize: "0.75em" }}>
              FAILED
            </div>
            <div
              style={{
                fontSize: "1.4em",
                fontWeight: 700,
                color:
                  c.total_failed > 0
                    ? "var(--fabric-red-700)"
                    : "var(--fabric-gray-500)",
              }}
            >
              {c.total_failed}
            </div>
          </div>
          <div className="psf-profile__field">
            <div className="psf-page__note" style={{ fontSize: "0.75em" }}>
              CREDITS USED
            </div>
            <div style={{ fontSize: "1.4em", fontWeight: 700 }}>
              {c.credits_used}
            </div>
          </div>
          <div className="psf-profile__field">
            <div className="psf-page__note" style={{ fontSize: "0.75em" }}>
              COST (RWF)
            </div>
            <div
              style={{
                fontSize: "1.4em",
                fontWeight: 700,
                color: "var(--fabric-orange-700)",
              }}
            >
              {Number(c.cost_estimate_rwf).toLocaleString()}
            </div>
          </div>
        </div>

        {/* Status breakdown chips */}
        <div
          style={{
            marginTop: "var(--fabric-space-4)",
            display: "flex",
            flexWrap: "wrap",
            gap: "var(--fabric-space-2)",
          }}
        >
          {Object.entries(counts)
            .filter(([_, n]) => n > 0)
            .map(([status, n]) => {
              const colors = RECIPIENT_STATUS_COLOR[status] || {
                bg: "var(--fabric-gray-100)",
                fg: "var(--fabric-gray-700)",
              };
              return (
                <button
                  key={status}
                  type="button"
                  onClick={() =>
                    setFilterStatus(filterStatus === status ? "" : status)
                  }
                  style={{
                    background: colors.bg,
                    color: colors.fg,
                    border: `1px solid ${filterStatus === status ? colors.fg : "transparent"}`,
                    padding: "6px 12px",
                    borderRadius: "999px",
                    fontSize: "0.85em",
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  {status.replace("_", " ")}: {n}
                </button>
              );
            })}
          {filterStatus && (
            <button
              type="button"
              onClick={() => setFilterStatus("")}
              className="fabric-button fabric-button--ghost"
              style={{ fontSize: "0.85em", padding: "4px 12px" }}
            >
              Clear filter
            </button>
          )}
        </div>
      </section>

      {/* ACTIONS */}
      {c.status === "draft" && (
        <section className="psf-profile__section psf-publish-panel">
          <h2 className="psf-profile__section-title">Dispatch</h2>
          <p
            className="psf-page__note"
            style={{ marginBottom: "var(--fabric-space-3)" }}
          >
            This campaign is a draft — no SMS has been sent yet. Sending
            dispatches
            <strong> {c.total_recipients}</strong> messages immediately and
            consumes approximately{" "}
            <strong>{c.total_recipients * c.segment_count}</strong> credits.
          </p>
          <div style={{ display: "flex", gap: "var(--fabric-space-3)" }}>
            <button
              type="button"
              className="psf-publish-panel__publish-btn"
              disabled={sending}
              onClick={() => handleSend("Send this campaign now")}
            >
              {sending ? "Sending…" : `✓ Send now (${c.total_recipients} SMS)`}
            </button>
          </div>
        </section>
      )}

      {(c.status === "completed" || c.status === "failed") &&
        hasFailedOrQueued && (
          <section className="psf-profile__section">
            <h2 className="psf-profile__section-title">
              Resend failed / queued
            </h2>
            <p
              className="psf-page__note"
              style={{ marginBottom: "var(--fabric-space-3)" }}
            >
              {counts.failed} failed + {counts.queued} queued ={" "}
              {counts.failed + counts.queued} to retry. Already-sent recipients
              are skipped automatically.
            </p>
            <button
              type="button"
              className="fabric-button fabric-button--ghost"
              disabled={sending}
              onClick={() => handleSend("Retry failed/queued")}
            >
              {sending ? "Retrying…" : "Retry failed/queued"}
            </button>
          </section>
        )}

      {/* RECIPIENTS TABLE */}
      <section className="psf-profile__section">
        <h2 className="psf-profile__section-title">
          Recipients ({filteredRecipients.length}
          {filterStatus && ` of ${c.recipients.length}`})
        </h2>

        <div className="psf-staff__table-wrap">
          <table className="psf-staff__table">
            <thead>
              <tr>
                <th>Phone number</th>
                <th>Status</th>
                <th>Credits</th>
                <th>Sent at</th>
                <th>Error</th>
              </tr>
            </thead>
            <tbody>
              {filteredRecipients.map((r) => {
                const colors = RECIPIENT_STATUS_COLOR[r.status] || {
                  bg: "transparent",
                  fg: "inherit",
                };
                return (
                  <tr key={r.recipient_id}>
                    <td className="psf-staff__mono">+{r.phone_number}</td>
                    <td>
                      <span
                        style={{
                          background: colors.bg,
                          color: colors.fg,
                          padding: "3px 10px",
                          borderRadius: "999px",
                          fontSize: "0.8em",
                          fontWeight: 600,
                        }}
                      >
                        {r.status.replace("_", " ")}
                      </span>
                    </td>
                    <td>{r.credits_used}</td>
                    <td
                      className="psf-page__note"
                      style={{ fontSize: "0.85em" }}
                    >
                      {r.sent_at ? new Date(r.sent_at).toLocaleString() : "—"}
                    </td>
                    <td
                      style={{
                        fontSize: "0.85em",
                        color: "var(--fabric-red-600)",
                      }}
                    >
                      {r.error_message || ""}
                    </td>
                  </tr>
                );
              })}
              {filteredRecipients.length === 0 && (
                <tr>
                  <td
                    colSpan={5}
                    style={{
                      textAlign: "center",
                      color: "var(--fabric-gray-500)",
                      padding: "var(--fabric-space-4)",
                    }}
                  >
                    No recipients with status "{filterStatus}".
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {c.status === "draft" && (
        <section
          className="psf-profile__section"
          style={{ borderLeft: "3px solid var(--fabric-red-500)" }}
        >
          <h2 className="psf-profile__section-title">Danger zone</h2>
          <p
            className="psf-page__note"
            style={{ marginBottom: "var(--fabric-space-3)" }}
          >
            Permanently deletes this draft campaign and all its recipient rows.
            Only available while the campaign is still in draft state.
          </p>
          <button
            type="button"
            className="fabric-button fabric-button--danger"
            disabled={deleting}
            onClick={handleDelete}
          >
            {deleting ? "Deleting…" : "Delete draft campaign"}
          </button>
        </section>
      )}

      <div className="psf-profile__actions">
        <Link
          href="/dashboard/sms"
          className="fabric-button fabric-button--ghost"
        >
          Back to campaigns
        </Link>
      </div>
    </div>
  );
}
