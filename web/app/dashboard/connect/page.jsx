"use client";

import Link from "next/link";
import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/lib/auth/context";
import {
  getStats,
  listRequests,
  listVenues,
  listFacilitators,
  scheduleMeeting,
} from "@/lib/connect/api";
import "./connect.css";

const KIND_LABEL = { b2b: "B2B", b2g: "B2G", g2b: "G2B", g2g: "G2G" };

function fmt(dt) {
  if (!dt) return "—";
  return new Date(dt).toLocaleString(undefined, {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function toLocalInput(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours(),
  )}:${pad(d.getMinutes())}`;
}

export default function ConnectOverviewPage() {
  const { accessToken } = useAuth();
  const [stats, setStats] = useState(null);
  const [requests, setRequests] = useState(null);
  const [venues, setVenues] = useState([]);
  const [facilitators, setFacilitators] = useState([]);
  const [status, setStatus] = useState("accepted");
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [scheduling, setScheduling] = useState(null);

  const load = useCallback(async () => {
    if (!accessToken) return;
    try {
      const [s, r] = await Promise.all([
        getStats(accessToken),
        listRequests(accessToken, { status, size: 30 }),
      ]);
      setStats(s);
      setRequests(r);
    } catch (e) {
      setError(e.message);
    }
  }, [accessToken, status]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!accessToken) return;
    listVenues(accessToken)
      .then(setVenues)
      .catch(() => {});
    listFacilitators(accessToken)
      .then((d) => setFacilitators(d.items || []))
      .catch(() => {});
  }, [accessToken]);

  function openScheduler(req) {
    const w = (req.proposed_windows || [])[0];
    const start = w?.starts_at ? toLocalInput(w.starts_at) : "";
    const end = start
      ? toLocalInput(
          new Date(
            new Date(w.starts_at).getTime() + req.duration_minutes * 60000,
          ).toISOString(),
        )
      : "";
    setNotice(null);
    setError(null);
    setScheduling({
      req,
      starts_at: start,
      ends_at: end,
      venue_id: req.preferred_venue_id || venues[0]?.venue_id || "",
      mode: req.mode || "in_person",
      meeting_link: "",
      facilitator_user_id: "",
      saving: false,
    });
  }

  async function submitSchedule(e) {
    e.preventDefault();
    setError(null);
    setScheduling((s) => ({ ...s, saving: true }));
    try {
      const payload = {
        starts_at: new Date(scheduling.starts_at).toISOString(),
        ends_at: new Date(scheduling.ends_at).toISOString(),
        mode: scheduling.mode,
        venue_id:
          scheduling.mode === "in_person" ? Number(scheduling.venue_id) : null,
        meeting_link: scheduling.meeting_link || null,
        facilitator_user_id: scheduling.facilitator_user_id
          ? Number(scheduling.facilitator_user_id)
          : null,
      };
      const m = await scheduleMeeting(
        accessToken,
        scheduling.req.request_id,
        payload,
      );
      setScheduling(null);
      setNotice(
        `Meeting ${m.reference_code} confirmed — both businesses have been texted.`,
      );
      load();
    } catch (e) {
      // The API returns structured conflict details on 409
      const conflicts = e.body?.detail?.conflicts;
      if (conflicts?.length) {
        setError(
          `That slot clashes: ${conflicts
            .map((c) =>
              c.type === "venue_busy"
                ? `${c.venue} is booked (${c.reference_code})`
                : c.type === "profile_busy"
                  ? `one business is already meeting (${c.reference_code})`
                  : c.type,
            )
            .join("; ")}`,
        );
      } else {
        setError(e.message);
      }
      setScheduling((s) => ({ ...s, saving: false }));
    }
  }

  const cards = stats
    ? [
        {
          label: "Profiles awaiting review",
          value: stats.profiles_pending,
          href: "/dashboard/connect/profiles?status=pending",
          warn: stats.profiles_pending > 0,
        },
        {
          label: "Live profiles",
          value: stats.profiles_verified,
          href: "/dashboard/connect/profiles",
        },
        { label: "Awaiting the other side", value: stats.requests_pending },
        {
          label: "Accepted — need scheduling",
          value: stats.requests_accepted,
          warn: stats.requests_accepted > 0,
        },
        {
          label: "Upcoming meetings",
          value: stats.meetings_upcoming,
          href: "/dashboard/connect/meetings",
        },
        { label: "Completed", value: stats.meetings_completed },
        { label: "No-shows", value: stats.meetings_no_show },
        { label: "Deals closed", value: stats.deals_closed },
      ]
    : [];

  return (
    <div className="psf-page">
      <div className="psf-page__header cn-header">
        <div>
          <h1 className="psf-page__title">Business Connect</h1>
          <p className="psf-page__lead">
            Meeting requests between businesses. A request only reaches this
            queue once the other side has agreed to meet.
          </p>
        </div>
        <div className="cn-header__links">
          <Link
            href="/dashboard/connect/profiles"
            className="fabric-button fabric-button--ghost"
          >
            Profiles
          </Link>
          <Link
            href="/dashboard/connect/meetings"
            className="fabric-button fabric-button--ghost"
          >
            Meetings
          </Link>
          <Link
            href="/dashboard/connect/venues"
            className="fabric-button fabric-button--ghost"
          >
            Venues
          </Link>
        </div>
      </div>

      {error && (
        <div className="psf-auth__alert psf-auth__alert--error">{error}</div>
      )}
      {notice && (
        <div className="psf-auth__alert psf-auth__alert--info">{notice}</div>
      )}

      <div className="cn-cards">
        {cards.map((c) => {
          const body = (
            <>
              <span className="cn-card__value">{c.value}</span>
              <span className="cn-card__label">{c.label}</span>
            </>
          );
          return c.href ? (
            <Link
              key={c.label}
              href={c.href}
              className={`cn-card ${c.warn ? "cn-card--warn" : ""}`}
            >
              {body}
            </Link>
          ) : (
            <div
              key={c.label}
              className={`cn-card ${c.warn ? "cn-card--warn" : ""}`}
            >
              {body}
            </div>
          );
        })}
      </div>

      <section className="psf-profile__section">
        <div className="cn-section__head">
          <h2 className="psf-profile__section-title">Requests</h2>
          <select
            className="fabric-input cn-select"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            <option value="accepted">Accepted — ready to schedule</option>
            <option value="pending">Waiting on the other business</option>
            <option value="scheduled">Scheduled</option>
            <option value="declined">Declined</option>
            <option value="">All</option>
          </select>
        </div>

        {requests && requests.items.length === 0 && (
          <p className="psf-page__note cn-empty">Nothing here right now.</p>
        )}

        {requests && requests.items.length > 0 && (
          <div className="psf-staff__table-wrap">
            <table className="psf-staff__table">
              <thead>
                <tr>
                  <th>Ref</th>
                  <th>From → To</th>
                  <th>Subject</th>
                  <th>Kind</th>
                  <th>Requested</th>
                  <th>Status</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {requests.items.map((r) => (
                  <tr key={r.request_id}>
                    <td className="cn-mono">{r.reference_code}</td>
                    <td>
                      <div className="cn-pair">
                        <span>
                          {r.requester_name} <em>({r.requester_country})</em>
                        </span>
                        <span className="cn-pair__arrow">↓</span>
                        <span>
                          {r.target_name} <em>({r.target_country})</em>
                        </span>
                      </div>
                    </td>
                    <td className="cn-subject">{r.subject}</td>
                    <td>
                      <span className="cn-kind">
                        {KIND_LABEL[r.meeting_kind] || r.meeting_kind}
                      </span>
                      <span className="cn-purpose">{r.connect_purpose}</span>
                    </td>
                    <td className="psf-page__note">{fmt(r.created_at)}</td>
                    <td>
                      <span
                        className={`psf-staff__status psf-staff__status--${r.status}`}
                      >
                        {r.status}
                      </span>
                    </td>
                    <td>
                      {r.status === "accepted" && (
                        <button
                          type="button"
                          className="fabric-button fabric-button--ghost"
                          onClick={() => openScheduler(r)}
                        >
                          Schedule
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {scheduling && (
        <div className="cn-modal" onClick={() => setScheduling(null)}>
          <div className="cn-modal__box" onClick={(e) => e.stopPropagation()}>
            <h2 className="cn-modal__title">Schedule meeting</h2>
            <p className="psf-page__note">
              {scheduling.req.requester_name} → {scheduling.req.target_name} ·{" "}
              {scheduling.req.duration_minutes} min
            </p>
            {(scheduling.req.proposed_windows || []).length > 0 && (
              <p className="psf-page__note cn-window">
                They're available:{" "}
                {scheduling.req.proposed_windows
                  .map((w) => `${fmt(w.starts_at)} – ${fmt(w.ends_at)}`)
                  .join(" | ")}
              </p>
            )}

            <form onSubmit={submitSchedule} className="cn-form">
              <div className="psf-profile__grid">
                <div className="psf-profile__field">
                  <label className="fabric-label">Starts *</label>
                  <input
                    type="datetime-local"
                    className="fabric-input"
                    value={scheduling.starts_at}
                    onChange={(e) =>
                      setScheduling((s) => ({
                        ...s,
                        starts_at: e.target.value,
                      }))
                    }
                    required
                  />
                </div>
                <div className="psf-profile__field">
                  <label className="fabric-label">Ends *</label>
                  <input
                    type="datetime-local"
                    className="fabric-input"
                    value={scheduling.ends_at}
                    onChange={(e) =>
                      setScheduling((s) => ({ ...s, ends_at: e.target.value }))
                    }
                    required
                  />
                </div>
                <div className="psf-profile__field">
                  <label className="fabric-label">Format</label>
                  <select
                    className="fabric-input"
                    value={scheduling.mode}
                    onChange={(e) =>
                      setScheduling((s) => ({ ...s, mode: e.target.value }))
                    }
                  >
                    <option value="in_person">In person</option>
                    <option value="virtual">Online</option>
                  </select>
                </div>
                {scheduling.mode === "in_person" ? (
                  <div className="psf-profile__field">
                    <label className="fabric-label">Venue *</label>
                    <select
                      className="fabric-input"
                      value={scheduling.venue_id}
                      onChange={(e) =>
                        setScheduling((s) => ({
                          ...s,
                          venue_id: e.target.value,
                        }))
                      }
                      required
                    >
                      {venues.map((v) => (
                        <option key={v.venue_id} value={v.venue_id}>
                          {v.name} ({v.capacity})
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <div className="psf-profile__field">
                    <label className="fabric-label">Meeting link</label>
                    <input
                      className="fabric-input"
                      value={scheduling.meeting_link}
                      onChange={(e) =>
                        setScheduling((s) => ({
                          ...s,
                          meeting_link: e.target.value,
                        }))
                      }
                      placeholder="https://…"
                    />
                  </div>
                )}
                <div className="psf-profile__field">
                  <label className="fabric-label">Facilitator</label>
                  <select
                    className="fabric-input"
                    value={scheduling.facilitator_user_id}
                    onChange={(e) =>
                      setScheduling((s) => ({
                        ...s,
                        facilitator_user_id: e.target.value,
                      }))
                    }
                  >
                    <option value="">— None —</option>
                    {facilitators.map((f) => (
                      <option key={f.user_id} value={f.user_id}>
                        {f.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {error && (
                <div className="psf-auth__alert psf-auth__alert--error">
                  {error}
                </div>
              )}

              <div className="psf-profile__actions">
                <button
                  type="button"
                  className="fabric-button fabric-button--ghost"
                  onClick={() => setScheduling(null)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="psf-auth__submit"
                  disabled={scheduling.saving}
                  style={{ maxWidth: 220 }}
                >
                  {scheduling.saving
                    ? "Confirming…"
                    : "Confirm & notify by SMS"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
