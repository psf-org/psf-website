"use client";

import Link from "next/link";
import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/lib/auth/context";
import { listVenues, createVenue, updateVenue } from "@/lib/connect/api";
import "../connect.css";

const TYPES = [
  ["psf_office", "PSF office"],
  ["expo_ground", "Expo ground"],
  ["external", "External / rented"],
  ["virtual", "Online"],
];

const BLANK = {
  name: "",
  slug: "",
  venue_type: "psf_office",
  address: "",
  capacity: 4,
  open_from: "08:00",
  open_to: "18:00",
  is_bookable: true,
  display_order: 0,
};

export default function ConnectVenuesPage() {
  const { accessToken } = useAuth();
  const [venues, setVenues] = useState([]);
  const [form, setForm] = useState(null);
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (!accessToken) return;
    try {
      setVenues(await listVenues(accessToken));
    } catch (e) {
      setError(e.message);
    }
  }, [accessToken]);

  useEffect(() => {
    load();
  }, [load]);

  function set(k, v) {
    setForm((f) => {
      const next = { ...f, [k]: v };
      // Auto-slug only while creating, and only if untouched
      if (
        k === "name" &&
        !f.venue_id &&
        (!f.slug || f.slug === slugify(f.name))
      ) {
        next.slug = slugify(v);
      }
      return next;
    });
  }

  function slugify(s) {
    return (s || "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 120);
  }

  async function submit(e) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      if (form.venue_id) {
        const { venue_id, slug, ...rest } = form;
        await updateVenue(accessToken, venue_id, rest);
      } else {
        await createVenue(accessToken, {
          ...form,
          capacity: Number(form.capacity),
        });
      }
      setForm(null);
      load();
    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="psf-page">
      <div className="psf-page__header cn-header">
        <div>
          <h1 className="psf-page__title">Meeting venues</h1>
          <p className="psf-page__lead">
            Rooms available for business meetings. A venue holds one meeting at
            a time — the system blocks double-booking automatically.
          </p>
        </div>
        <div className="cn-header__links">
          <Link
            href="/dashboard/connect"
            className="fabric-button fabric-button--ghost"
          >
            ← Overview
          </Link>
          <button
            type="button"
            className="psf-auth__submit"
            style={{ maxWidth: 160 }}
            onClick={() => setForm({ ...BLANK })}
          >
            + New venue
          </button>
        </div>
      </div>

      {error && (
        <div className="psf-auth__alert psf-auth__alert--error">{error}</div>
      )}

      <section className="psf-profile__section">
        <div className="psf-staff__table-wrap">
          <table className="psf-staff__table">
            <thead>
              <tr>
                <th>Venue</th>
                <th>Type</th>
                <th>Capacity</th>
                <th>Hours</th>
                <th>Bookable</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {venues.map((v) => (
                <tr key={v.venue_id}>
                  <td>
                    <strong>{v.name}</strong>
                    {v.address && (
                      <span className="cn-profile__tag">{v.address}</span>
                    )}
                  </td>
                  <td>
                    {TYPES.find(([t]) => t === v.venue_type)?.[1] ||
                      v.venue_type}
                  </td>
                  <td>{v.capacity}</td>
                  <td className="psf-page__note">—</td>
                  <td>{v.is_bookable === false ? "No" : "Yes"}</td>
                  <td>
                    <button
                      type="button"
                      className="fabric-button fabric-button--ghost"
                      onClick={() =>
                        setForm({
                          venue_id: v.venue_id,
                          name: v.name,
                          slug: v.slug,
                          venue_type: v.venue_type,
                          address: v.address || "",
                          capacity: v.capacity,
                          open_from: "08:00",
                          open_to: "18:00",
                          is_bookable: v.is_bookable !== false,
                          display_order: 0,
                        })
                      }
                    >
                      Edit
                    </button>
                  </td>
                </tr>
              ))}
              {venues.length === 0 && (
                <tr>
                  <td colSpan={6} className="cn-empty">
                    No venues yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {form && (
        <div className="cn-modal" onClick={() => setForm(null)}>
          <div className="cn-modal__box" onClick={(e) => e.stopPropagation()}>
            <h2 className="cn-modal__title">
              {form.venue_id ? "Edit venue" : "New venue"}
            </h2>
            <form onSubmit={submit} className="cn-form">
              <div className="psf-profile__grid">
                <div className="psf-profile__field">
                  <label className="fabric-label">Name *</label>
                  <input
                    className="fabric-input"
                    value={form.name}
                    onChange={(e) => set("name", e.target.value)}
                    required
                  />
                </div>
                {!form.venue_id && (
                  <div className="psf-profile__field">
                    <label className="fabric-label">Slug *</label>
                    <input
                      className="fabric-input"
                      value={form.slug}
                      onChange={(e) => set("slug", e.target.value)}
                      required
                    />
                  </div>
                )}
                <div className="psf-profile__field">
                  <label className="fabric-label">Type</label>
                  <select
                    className="fabric-input"
                    value={form.venue_type}
                    onChange={(e) => set("venue_type", e.target.value)}
                  >
                    {TYPES.map(([v, l]) => (
                      <option key={v} value={v}>
                        {l}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="psf-profile__field">
                  <label className="fabric-label">Capacity</label>
                  <input
                    className="fabric-input"
                    type="number"
                    min={1}
                    value={form.capacity}
                    onChange={(e) => set("capacity", e.target.value)}
                  />
                </div>
                <div className="psf-profile__field">
                  <label className="fabric-label">Open from</label>
                  <input
                    className="fabric-input"
                    type="time"
                    value={form.open_from}
                    onChange={(e) => set("open_from", e.target.value)}
                  />
                </div>
                <div className="psf-profile__field">
                  <label className="fabric-label">Open to</label>
                  <input
                    className="fabric-input"
                    type="time"
                    value={form.open_to}
                    onChange={(e) => set("open_to", e.target.value)}
                  />
                </div>
                <div
                  className="psf-profile__field"
                  style={{ gridColumn: "1 / -1" }}
                >
                  <label className="fabric-label">Address</label>
                  <input
                    className="fabric-input"
                    value={form.address}
                    onChange={(e) => set("address", e.target.value)}
                  />
                </div>
              </div>

              <label
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "var(--fabric-space-2)",
                  cursor: "pointer",
                }}
              >
                <input
                  type="checkbox"
                  checked={form.is_bookable}
                  onChange={(e) => set("is_bookable", e.target.checked)}
                />
                Available for booking
              </label>

              <div className="psf-profile__actions">
                <button
                  type="button"
                  className="fabric-button fabric-button--ghost"
                  onClick={() => setForm(null)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="psf-auth__submit"
                  disabled={saving}
                  style={{ maxWidth: 180 }}
                >
                  {saving ? "Saving…" : "Save venue"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
