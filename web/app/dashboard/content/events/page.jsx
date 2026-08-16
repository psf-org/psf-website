"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/lib/auth/context";
import { listEvents } from "@/lib/events/api";

const STATUS_VARIANT = {
  draft: "inactive",
  review: "suspended",
  published: "active",
  archived: "inactive",
};

export default function EventsListPage() {
  const { accessToken } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [filters, setFilters] = useState({
    status: "",
    timeframe: "upcoming",
    q: "",
  });
  const [page, setPage] = useState(1);

  const load = useCallback(async () => {
    if (!accessToken) return;
    setError(null);
    try {
      setData(await listEvents(accessToken, { ...filters, page, size: 20 }));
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

  // Group events by month for clearer chronology
  const grouped = data ? groupByMonth(data.items) : new Map();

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
          <h1 className="psf-page__title">Events</h1>
          <p className="psf-page__lead">
            Upcoming and past PSF events. Add to the public calendar.
          </p>
        </div>
        <Link
          href="/dashboard/content/events/new"
          className="psf-auth__submit"
          style={{ maxWidth: "200px" }}
        >
          + New event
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
              placeholder="Title, slug, or location"
              value={filters.q}
              onChange={(e) => applyFilter("q", e.target.value)}
            />
          </div>
          <div className="psf-profile__field">
            <label className="fabric-label">Timeframe</label>
            <select
              className="fabric-input"
              value={filters.timeframe}
              onChange={(e) => applyFilter("timeframe", e.target.value)}
            >
              <option value="upcoming">Upcoming</option>
              <option value="past">Past</option>
              <option value="">All</option>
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
              <option value="draft">Draft</option>
              <option value="review">In review</option>
              <option value="published">Published</option>
              <option value="archived">Archived</option>
            </select>
          </div>
        </div>

        {data && data.items.length === 0 && (
          <p
            className="psf-page__note"
            style={{ textAlign: "center", padding: "var(--fabric-space-6)" }}
          >
            No events match these filters.
          </p>
        )}

        {data &&
          Array.from(grouped.entries()).map(([monthLabel, items]) => (
            <div
              key={monthLabel}
              style={{ marginBottom: "var(--fabric-space-5)" }}
            >
              <h3
                style={{
                  color: "var(--fabric-orange-600)",
                  marginBottom: "var(--fabric-space-3)",
                  fontSize: "0.9rem",
                  textTransform: "uppercase",
                  letterSpacing: "0.05em",
                }}
              >
                {monthLabel}
              </h3>
              <div className="psf-event-list">
                {items.map((e) => (
                  <Link
                    key={e.event_id}
                    href={`/dashboard/content/events/${e.event_id}`}
                    className="psf-event-card"
                  >
                    <div className="psf-event-card__date">
                      <div className="psf-event-card__day">
                        {new Date(e.starts_at).getDate()}
                      </div>
                      <div className="psf-event-card__weekday">
                        {new Date(e.starts_at).toLocaleDateString("en-US", {
                          weekday: "short",
                        })}
                      </div>
                    </div>
                    <div className="psf-event-card__body">
                      <div className="psf-event-card__title">
                        {e.title_en}
                        {e.is_featured && (
                          <span
                            style={{
                              color: "var(--fabric-orange-500)",
                              marginLeft: 8,
                            }}
                          >
                            ★
                          </span>
                        )}
                      </div>
                      <div className="psf-event-card__meta">
                        {!e.is_all_day &&
                          new Date(e.starts_at).toLocaleTimeString("en-US", {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        {e.location_name && <> · {e.location_name}</>}
                      </div>
                      <div
                        className="psf-event-card__row"
                        style={{ marginTop: 6 }}
                      >
                        <span
                          className={`psf-staff__status psf-staff__status--${STATUS_VARIANT[e.status]}`}
                        >
                          {e.status}
                        </span>
                        {e.registration_required && (
                          <span className="psf-event-card__pill">
                            Registration required
                          </span>
                        )}
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          ))}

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

function groupByMonth(items) {
  const map = new Map();
  for (const it of items) {
    const d = new Date(it.starts_at);
    const key = d.toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
    });
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(it);
  }
  return map;
}
