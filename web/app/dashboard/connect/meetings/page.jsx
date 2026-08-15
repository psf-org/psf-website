"use client";

import Link from "next/link";
import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/lib/auth/context";
import { listMeetings, updateMeeting, listVenues } from "@/lib/connect/api";
import "../connect.css";

function fmt(dt) {
  if (!dt) return "—";
  return new Date(dt).toLocaleString(undefined, {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function ConnectMeetingsPage() {
  const { accessToken } = useAuth();
  const [data, setData] = useState(null);
  const [venues, setVenues] = useState([]);
  const [status, setStatus] = useState("scheduled");
  const [venueId, setVenueId] = useState("");
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [outcome, setOutcome] = useState(null);

  const load = useCallback(async () => {
    if (!accessToken) return;
    try {
      setData(
        await listMeetings(accessToken, {
          status,
          venue_id: venueId || undefined,
          size: 100,
        }),
      );
    } catch (e) {
      setError(e.message);
    }
  }, [accessToken, status, venueId]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (accessToken)
      listVenues(accessToken)
        .then(setVenues)
        .catch(() => {});
  }, [accessToken]);

  async function setMeetingStatus(m, newStatus) {
    if (
      newStatus === "cancelled" &&
      !confirm(`Cancel ${m.reference_code}? Both businesses will be texted.`)
    )
      return;
    setError(null);
    setNotice(null);
    try {
      await updateMeeting(accessToken, m.meeting_id, { status: newStatus });
      setNotice(`${m.reference_code} marked ${newStatus.replace("_", " ")}.`);
      load();
    } catch (e) {
      setError(e.message);
    }
  }

  async function saveOutcome(e) {
    e.preventDefault();
    try {
      await updateMeeting(accessToken, outcome.meeting_id, {
        status: "completed",
        outcome_notes: outcome.notes.trim() || null,
        outcome_rating: outcome.rating ? Number(outcome.rating) : null,
        deal_intent: outcome.deal_intent || null,
      });
      setOutcome(null);
      setNotice("Outcome recorded.");
      load();
    } catch (e) {
      setError(e.message);
    }
  }

  return (
    <div className="psf-page">
      <div className="psf-page__header cn-header">
        <div>
          <h1 className="psf-page__title">Meetings</h1>
          <p className="psf-page__lead">
            Confirmed meetings. Recording outcomes here is what turns this into
            a report PSF can show its board.
          </p>
        </div>
        <Link
          href="/dashboard/connect"
          className="fabric-button fabric-button--ghost"
        >
          ← Overview
        </Link>
      </div>

      {error && (
        <div className="psf-auth__alert psf-auth__alert--error">{error}</div>
      )}
      {notice && (
        <div className="psf-auth__alert psf-auth__alert--info">{notice}</div>
      )}

      <section className="psf-profile__section">
        <div className="cn-section__head">
          <div
            style={{
              display: "flex",
              gap: "var(--fabric-space-3)",
              flexWrap: "wrap",
            }}
          >
            <select
              className="fabric-input cn-select"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            >
              <option value="scheduled">Scheduled</option>
              <option value="checked_in">Checked in</option>
              <option value="completed">Completed</option>
              <option value="no_show">No-show</option>
              <option value="cancelled">Cancelled</option>
              <option value="">All</option>
            </select>
            <select
              className="fabric-input cn-select"
              value={venueId}
              onChange={(e) => setVenueId(e.target.value)}
            >
              <option value="">All venues</option>
              {venues.map((v) => (
                <option key={v.venue_id} value={v.venue_id}>
                  {v.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {data && data.items.length === 0 && (
          <p className="psf-page__note cn-empty">No meetings here.</p>
        )}

        {data && data.items.length > 0 && (
          <div className="psf-staff__table-wrap">
            <table className="psf-staff__table">
              <thead>
                <tr>
                  <th>Ref</th>
                  <th>When</th>
                  <th>Who</th>
                  <th>Venue</th>
                  <th>Status</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((m) => (
                  <tr key={m.meeting_id}>
                    <td className="cn-mono">{m.reference_code}</td>
                    <td>{fmt(m.starts_at)}</td>
                    <td>
                      <div className="cn-pair">
                        <span>{m.requester_name}</span>
                        <span className="cn-pair__arrow">↓</span>
                        <span>{m.target_name}</span>
                      </div>
                      {m.subject && (
                        <span className="cn-profile__tag">{m.subject}</span>
                      )}
                    </td>
                    <td>
                      {m.venue_name || (m.mode === "virtual" ? "Online" : "—")}
                    </td>
                    <td>
                      <span
                        className={`psf-staff__status psf-staff__status--${m.status}`}
                      >
                        {m.status.replace("_", " ")}
                      </span>
                      {m.deal_intent && m.deal_intent !== "none" && (
                        <span className="cn-featured">
                          {m.deal_intent.replace("_", " ")}
                        </span>
                      )}
                    </td>
                    <td>
                      <div className="cn-actions">
                        {m.status === "scheduled" && (
                          <>
                            <button
                              type="button"
                              className="fabric-button fabric-button--ghost"
                              onClick={() => setMeetingStatus(m, "checked_in")}
                            >
                              Check in
                            </button>
                            <button
                              type="button"
                              className="fabric-button fabric-button--ghost"
                              onClick={() => setMeetingStatus(m, "no_show")}
                            >
                              No-show
                            </button>
                          </>
                        )}
                        {(m.status === "checked_in" ||
                          m.status === "scheduled") && (
                          <button
                            type="button"
                            className="fabric-button fabric-button--ghost"
                            onClick={() =>
                              setOutcome({
                                meeting_id: m.meeting_id,
                                reference_code: m.reference_code,
                                notes: m.outcome_notes || "",
                                rating: m.outcome_rating || "",
                                deal_intent: m.deal_intent || "",
                              })
                            }
                          >
                            Record outcome
                          </button>
                        )}
                        {m.status !== "cancelled" &&
                          m.status !== "completed" && (
                            <button
                              type="button"
                              className="fabric-button fabric-button--danger"
                              onClick={() => setMeetingStatus(m, "cancelled")}
                            >
                              Cancel
                            </button>
                          )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {outcome && (
        <div className="cn-modal" onClick={() => setOutcome(null)}>
          <div className="cn-modal__box" onClick={(e) => e.stopPropagation()}>
            <h2 className="cn-modal__title">
              Record outcome — {outcome.reference_code}
            </h2>
            <form onSubmit={saveOutcome} className="cn-form">
              <div className="psf-profile__field">
                <label className="fabric-label">What came out of it?</label>
                <textarea
                  className="fabric-input"
                  rows={4}
                  value={outcome.notes}
                  onChange={(e) =>
                    setOutcome((o) => ({ ...o, notes: e.target.value }))
                  }
                  placeholder="Agreements reached, next steps, follow-up needed…"
                />
              </div>
              <div className="psf-profile__grid">
                <div className="psf-profile__field">
                  <label className="fabric-label">How did it go?</label>
                  <select
                    className="fabric-input"
                    value={outcome.rating}
                    onChange={(e) =>
                      setOutcome((o) => ({ ...o, rating: e.target.value }))
                    }
                  >
                    <option value="">Not rated</option>
                    <option value="5">5 — excellent</option>
                    <option value="4">4 — good</option>
                    <option value="3">3 — fair</option>
                    <option value="2">2 — poor</option>
                    <option value="1">1 — no value</option>
                  </select>
                </div>
                <div className="psf-profile__field">
                  <label className="fabric-label">Business outcome</label>
                  <select
                    className="fabric-input"
                    value={outcome.deal_intent}
                    onChange={(e) =>
                      setOutcome((o) => ({ ...o, deal_intent: e.target.value }))
                    }
                  >
                    <option value="">—</option>
                    <option value="none">Nothing yet</option>
                    <option value="discussing">Still discussing</option>
                    <option value="mou">MoU signed</option>
                    <option value="deal_closed">Deal closed</option>
                  </select>
                </div>
              </div>
              <div className="psf-profile__actions">
                <button
                  type="button"
                  className="fabric-button fabric-button--ghost"
                  onClick={() => setOutcome(null)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="psf-auth__submit"
                  style={{ maxWidth: 220 }}
                >
                  Save & mark completed
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
