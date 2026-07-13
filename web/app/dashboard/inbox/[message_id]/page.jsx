"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth/context";
import {
  getInboxMessage,
  updateInboxMessage,
  respondToMessage,
  toggleTestimonialApproval,
  deleteInboxMessage,
} from "@/lib/admin/inbox/api";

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

export default function InboxMessagePage() {
  const { message_id } = useParams();
  const router = useRouter();
  const { accessToken } = useAuth();

  const [msg, setMsg] = useState(null);
  const [error, setError] = useState(null);
  const [savedAt, setSavedAt] = useState(null);

  const [responseText, setResponseText] = useState("");
  const [responseVia, setResponseVia] = useState("sms"); // was "email"

  const [markResolved, setMarkResolved] = useState(true);
  const [responding, setResponding] = useState(false);

  const [testimonialDisplayText, setTestimonialDisplayText] = useState("");
  const [togglingTestimonial, setTogglingTestimonial] = useState(false);

  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    if (!accessToken) return;
    try {
      const data = await getInboxMessage(accessToken, message_id);
      setMsg(data);
      setTestimonialDisplayText(data.testimonial_display_text || "");
    } catch (e) {
      setError(e.body?.detail || e.message);
    }
  }, [accessToken, message_id]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleQuickUpdate(field, value) {
    setError(null);
    try {
      const updated = await updateInboxMessage(accessToken, message_id, {
        [field]: value,
      });
      setMsg(updated);
      setSavedAt(new Date());
    } catch (e) {
      setError(e.body?.detail || e.message);
    }
  }

  async function handleRespond(e) {
    e.preventDefault();
    setError(null);
    setResponding(true);
    try {
      const updated = await respondToMessage(accessToken, message_id, {
        response_text: responseText,
        response_via: responseVia,
        mark_resolved: markResolved,
      });
      setMsg(updated);
      setResponseText("");
      setSavedAt(new Date());

      const delivery = updated.extra_metadata?.last_delivery;
      if (delivery?.status === "sms_failed") {
        setError(
          `Reply saved, but SMS delivery failed: ${delivery.error}. You can resend from the message.`,
        );
      } else if (delivery?.status === "no_phone") {
        setError("Reply saved. No phone number on file, so no SMS was sent.");
      }
    } catch (e) {
      setError(e.body?.detail || e.message);
    } finally {
      setResponding(false);
    }
  }

  async function handleApprove(approved) {
    setTogglingTestimonial(true);
    setError(null);
    try {
      const updated = await toggleTestimonialApproval(
        accessToken,
        message_id,
        approved,
        approved && testimonialDisplayText ? testimonialDisplayText : null,
      );
      setMsg(updated);
      setSavedAt(new Date());
    } catch (e) {
      setError(e.body?.detail || e.message);
    } finally {
      setTogglingTestimonial(false);
    }
  }

  async function handleDelete() {
    if (!confirm("Permanently delete this message? This cannot be undone."))
      return;
    setDeleting(true);
    try {
      await deleteInboxMessage(accessToken, message_id);
      router.push("/dashboard/inbox");
    } catch (e) {
      setError(e.body?.detail || e.message);
      setDeleting(false);
    }
  }

  if (!msg)
    return (
      <div className="psf-page">
        <p>Loading message…</p>
      </div>
    );

  return (
    <div className="psf-page">
      <div className="psf-page__header">
        <h1 className="psf-page__title">
          {msg.subject || `Message #${msg.message_id}`}
        </h1>
        <p className="psf-page__lead">
          <span className="psf-staff__mono">{msg.category}</span>
          {" · "}status <strong>{msg.status}</strong>
          {" · "}submitted {new Date(msg.submitted_at).toLocaleString()}
        </p>
      </div>

      {error && (
        <div className="psf-auth__alert psf-auth__alert--error">{error}</div>
      )}
      {savedAt && (
        <div className="psf-auth__alert psf-auth__alert--info">
          Saved at {savedAt.toLocaleTimeString()}.
        </div>
      )}

      <section className="psf-profile__section">
        <h2 className="psf-profile__section-title">From</h2>
        <div className="psf-profile__grid">
          <div className="psf-profile__field">
            <div className="psf-page__note" style={{ fontSize: "0.75em" }}>
              NAME
            </div>
            <div style={{ fontWeight: 600 }}>{msg.submitter_name}</div>
          </div>
          {msg.submitter_organization && (
            <div className="psf-profile__field">
              <div className="psf-page__note" style={{ fontSize: "0.75em" }}>
                ORGANIZATION
              </div>
              <div>{msg.submitter_organization}</div>
            </div>
          )}
          {msg.submitter_email && (
            <div className="psf-profile__field">
              <div className="psf-page__note" style={{ fontSize: "0.75em" }}>
                EMAIL
              </div>
              <div>
                <a href={`mailto:${msg.submitter_email}`}>
                  {msg.submitter_email}
                </a>
              </div>
            </div>
          )}
          {msg.submitter_phone && (
            <div className="psf-profile__field">
              <div className="psf-page__note" style={{ fontSize: "0.75em" }}>
                PHONE
              </div>
              <div>
                <a href={`tel:${msg.submitter_phone}`}>{msg.submitter_phone}</a>
              </div>
            </div>
          )}
        </div>
      </section>

      <section className="psf-profile__section">
        <h2 className="psf-profile__section-title">Message</h2>
        <div
          style={{
            background: "var(--fabric-gray-50)",
            padding: "var(--fabric-space-4)",
            borderRadius: "var(--fabric-radius)",
            whiteSpace: "pre-wrap",
            fontFamily: "var(--fabric-font-sans)",
          }}
        >
          {msg.body}
        </div>
      </section>

      <section className="psf-profile__section">
        <h2 className="psf-profile__section-title">Triage</h2>
        <div className="psf-profile__grid">
          <div className="psf-profile__field">
            <label className="fabric-label">Status</label>
            <select
              className="fabric-input"
              value={msg.status}
              onChange={(e) => handleQuickUpdate("status", e.target.value)}
            >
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
              value={msg.service_category || ""}
              onChange={(e) =>
                handleQuickUpdate("service_category", e.target.value || null)
              }
            >
              <option value="">— None —</option>
              {SERVICE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c.replace(/_/g, " ")}
                </option>
              ))}
            </select>
          </div>
          <div className="psf-profile__field">
            <label className="fabric-label">Linked event ID (optional)</label>
            <input
              type="number"
              className="fabric-input"
              value={msg.service_event_id || ""}
              onChange={(e) =>
                handleQuickUpdate(
                  "service_event_id",
                  e.target.value ? parseInt(e.target.value) : null,
                )
              }
            />
          </div>
        </div>
      </section>

      {msg.response_text ? (
        <section className="psf-profile__section">
          <h2 className="psf-profile__section-title">Response sent</h2>
          <p className="psf-page__note">
            via <strong>{msg.response_via}</strong> on{" "}
            {msg.responded_at && new Date(msg.responded_at).toLocaleString()}
            {msg.responded_by_name_cached && (
              <> by {msg.responded_by_name_cached}</>
            )}
          </p>
          <div
            style={{
              background: "var(--fabric-green-50)",
              padding: "var(--fabric-space-4)",
              borderRadius: "var(--fabric-radius)",
              whiteSpace: "pre-wrap",
            }}
          >
            {msg.response_text}
          </div>
        </section>
      ) : (
        <section className="psf-profile__section">
          <h2 className="psf-profile__section-title">Respond</h2>
          <form onSubmit={handleRespond}>
            <div className="psf-profile__field">
              <label className="fabric-label">Reply text</label>
              <textarea
                className="fabric-input"
                rows={6}
                value={responseText}
                onChange={(e) => setResponseText(e.target.value)}
                placeholder="Type your response here…"
                required
              />
            </div>
            <div
              className="psf-profile__grid"
              style={{ marginTop: "var(--fabric-space-3)" }}
            >
              <div className="psf-profile__field">
                <label className="fabric-label">Channel</label>
                <select
                  className="fabric-input"
                  value={responseVia}
                  onChange={(e) => setResponseVia(e.target.value)}
                >
                  <option value="sms">SMS</option>
                  <option value="email">Email</option>
                  <option value="phone">Phone (logged only)</option>
                  <option value="none">No outbound (internal note)</option>
                </select>
              </div>
              <div className="psf-profile__field">
                <label
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "var(--fabric-space-2)",
                    cursor: "pointer",
                    marginTop: "1.5em",
                  }}
                >
                  <input
                    type="checkbox"
                    checked={markResolved}
                    onChange={(e) => setMarkResolved(e.target.checked)}
                  />
                  Mark as resolved
                </label>
              </div>
            </div>

            <p
              className="psf-page__note"
              style={{ marginTop: "var(--fabric-space-3)" }}
            >
              SMS responses are delivered immediately via InTouch to the
              submitter's phone. Email/Phone/None are recorded for your records.
            </p>

            <div style={{ marginTop: "var(--fabric-space-3)" }}>
              <button
                type="submit"
                className="psf-auth__submit"
                disabled={responding}
                style={{ maxWidth: "200px" }}
              >
                {responding ? "Saving…" : "Record response"}
              </button>
            </div>
          </form>
        </section>
      )}

      <section className="psf-profile__section">
        <h2 className="psf-profile__section-title">Public testimonial</h2>
        <p
          className="psf-page__note"
          style={{ marginBottom: "var(--fabric-space-3)" }}
        >
          If this message is positive and worth showcasing publicly, approve it
          as a testimonial. You can edit the display text to trim, fix typos, or
          anonymize. Original body is preserved.
        </p>
        <div className="psf-profile__field">
          <label className="fabric-label">
            Display text (optional override of original body)
          </label>
          <textarea
            className="fabric-input"
            rows={4}
            value={testimonialDisplayText}
            onChange={(e) => setTestimonialDisplayText(e.target.value)}
            placeholder="Leave empty to use the original message body verbatim."
          />
        </div>
        <div
          style={{
            marginTop: "var(--fabric-space-3)",
            display: "flex",
            gap: "var(--fabric-space-3)",
          }}
        >
          {msg.is_testimonial_approved ? (
            <>
              <span
                style={{
                  color: "var(--fabric-orange-600)",
                  fontWeight: 600,
                  display: "flex",
                  alignItems: "center",
                }}
              >
                ⭐ Approved as public testimonial
              </span>
              <button
                type="button"
                className="fabric-button fabric-button--ghost"
                disabled={togglingTestimonial}
                onClick={() => handleApprove(false)}
              >
                Unapprove
              </button>
            </>
          ) : (
            <button
              type="button"
              className="psf-auth__submit"
              style={{ maxWidth: "260px" }}
              disabled={togglingTestimonial}
              onClick={() => handleApprove(true)}
            >
              ⭐ Approve as public testimonial
            </button>
          )}
        </div>
      </section>

      <section className="psf-profile__section">
        <h2 className="psf-profile__section-title">Submission metadata</h2>
        <div className="psf-profile__grid">
          {msg.source_url && (
            <div className="psf-profile__field">
              <div className="psf-page__note" style={{ fontSize: "0.75em" }}>
                SOURCE URL
              </div>
              <div className="psf-staff__mono" style={{ fontSize: "0.85em" }}>
                {msg.source_url}
              </div>
            </div>
          )}
          {msg.submitter_ip && (
            <div className="psf-profile__field">
              <div className="psf-page__note" style={{ fontSize: "0.75em" }}>
                IP
              </div>
              <div className="psf-staff__mono" style={{ fontSize: "0.85em" }}>
                {msg.submitter_ip}
              </div>
            </div>
          )}
        </div>
      </section>

      <section
        className="psf-profile__section"
        style={{ borderLeft: "3px solid var(--fabric-red-500)" }}
      >
        <h2 className="psf-profile__section-title">Danger zone</h2>
        <p
          className="psf-page__note"
          style={{ marginBottom: "var(--fabric-space-3)" }}
        >
          Permanently removes this message. Use sparingly — usually 'Spam'
          status is preferred so you retain history.
        </p>
        <button
          type="button"
          className="fabric-button fabric-button--danger"
          disabled={deleting}
          onClick={handleDelete}
        >
          {deleting ? "Deleting…" : "Delete message"}
        </button>
      </section>

      <div className="psf-profile__actions">
        <Link
          href="/dashboard/inbox"
          className="fabric-button fabric-button--ghost"
        >
          Back to inbox
        </Link>
      </div>
    </div>
  );
}
