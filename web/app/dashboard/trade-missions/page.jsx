"use client";

import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/lib/auth/context";
import "./trade-missions.css";

const API = "/api/v1/content/trade-missions";

const BLANK = {
  mission_code: "",
  slug: "",
  title_en: "",
  summary_en: "",
  content_en: "",
  destination_country: "",
  destination_city: "",
  departure_date: "",
  return_date: "",
  registration_deadline: "",
  max_participants: "",
  registration_url: "",
  status: "draft",
  is_featured: false,
  is_publicly_visible: true,
};

function slugify(s) {
  return (s || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 120);
}

// Turn a FastAPI error (string OR 422 array) into readable text.
function formatError(detail, status) {
  if (!detail) return `Request failed (${status || "error"})`;
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) {
    return detail
      .map((d) => {
        const field = Array.isArray(d.loc) ? d.loc[d.loc.length - 1] : "field";
        return `${field}: ${d.msg || "invalid"}`;
      })
      .join(" · ");
  }
  return JSON.stringify(detail);
}

export default function TradeMissionsAdminPage() {
  const { accessToken } = useAuth();
  const [items, setItems] = useState([]);
  const [form, setForm] = useState(null);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [saving, setSaving] = useState(false);

  const authFetch = useCallback(
    async (path, options = {}) => {
      const res = await fetch(`${API}${path}`, {
        ...options,
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
          ...(options.headers || {}),
        },
      });
      if (res.status === 204) return null;
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(formatError(data.detail, res.status));
      return data;
    },
    [accessToken],
  );

  const load = useCallback(async () => {
    if (!accessToken) return;
    try {
      setItems(await authFetch(""));
    } catch (e) {
      setError(e.message);
    }
  }, [accessToken, authFetch]);

  useEffect(() => {
    load();
  }, [load]);

  function set(k, v) {
    setForm((f) => {
      const next = { ...f, [k]: v };
      if (
        k === "title_en" &&
        !f.mission_id &&
        (!f.slug || f.slug === slugify(f.title_en))
      ) {
        next.slug = slugify(v);
      }
      return next;
    });
  }

  // Build a clean payload: drop empty strings so optional fields stay null,
  // and coerce number/date fields to the shape the API expects.
  function buildPayload(f) {
    const p = {};
    const put = (k, v) => {
      if (v !== "" && v !== null && v !== undefined) p[k] = v;
    };
    put("mission_code", f.mission_code.trim());
    put("slug", f.slug.trim());
    put("title_en", f.title_en.trim());
    put("summary_en", f.summary_en.trim());
    put("content_en", f.content_en.trim());
    put("destination_country", f.destination_country.trim());
    put("destination_city", f.destination_city.trim());
    put("departure_date", f.departure_date || null);
    put("return_date", f.return_date || null);
    put("registration_deadline", f.registration_deadline || null);
    if (f.max_participants !== "" && f.max_participants != null)
      p.max_participants = Number(f.max_participants);
    put("registration_url", f.registration_url.trim());
    p.status = f.status;
    p.is_featured = !!f.is_featured;
    p.is_publicly_visible = !!f.is_publicly_visible;
    return p;
  }

  async function submit(e) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const payload = buildPayload(form);
      if (form.mission_id) {
        delete payload.mission_code; // code + slug are immutable after create
        delete payload.slug;
        await authFetch(`/${form.mission_id}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        });
        setNotice("Trade mission updated.");
      } else {
        await authFetch("", { method: "POST", body: JSON.stringify(payload) });
        setNotice("Trade mission created.");
      }
      setForm(null);
      load();
    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  }

  async function remove(m) {
    if (!confirm(`Delete "${m.title_en}"? This cannot be undone.`)) return;
    setError(null);
    try {
      await authFetch(`/${m.mission_id}`, { method: "DELETE" });
      setNotice("Trade mission deleted.");
      load();
    } catch (e) {
      setError(e.message);
    }
  }

  function openEdit(m) {
    setError(null);
    setForm({
      mission_id: m.mission_id,
      mission_code: m.mission_code || "",
      slug: m.slug || "",
      title_en: m.title_en || "",
      summary_en: m.summary_en || "",
      content_en: m.content_en || "",
      destination_country: m.destination_country || "",
      destination_city: m.destination_city || "",
      departure_date: (m.departure_date || "").slice(0, 10),
      return_date: (m.return_date || "").slice(0, 10),
      registration_deadline: (m.registration_deadline || "").slice(0, 10),
      max_participants: m.max_participants ?? "",
      registration_url: m.registration_url || "",
      status: m.status || "draft",
      is_featured: !!m.is_featured,
      is_publicly_visible: m.is_publicly_visible !== false,
    });
  }

  return (
    <div className="psf-page">
      <div className="psf-page__header tm-header">
        <div>
          <h1 className="psf-page__title">Trade missions</h1>
          <p className="psf-page__lead">
            Business delegations and trade missions. Published missions appear
            on the public site under Events.
          </p>
        </div>
        <button
          type="button"
          className="psf-auth__submit tm-new-btn"
          onClick={() => {
            setError(null);
            setForm({ ...BLANK });
          }}
        >
          + New mission
        </button>
      </div>

      {error && (
        <div className="psf-auth__alert psf-auth__alert--error">{error}</div>
      )}
      {notice && (
        <div className="psf-auth__alert psf-auth__alert--info">{notice}</div>
      )}

      <section className="psf-profile__section">
        <div className="psf-staff__table-wrap">
          <table className="psf-staff__table">
            <thead>
              <tr>
                <th>Title</th>
                <th>Destination</th>
                <th>Dates</th>
                <th>Status</th>
                <th>Public</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {items.map((m) => (
                <tr key={m.mission_id}>
                  <td>
                    <strong>{m.title_en}</strong>
                  </td>
                  <td>
                    {m.destination_country || "—"}
                    {m.destination_city ? `, ${m.destination_city}` : ""}
                  </td>
                  <td className="psf-page__note">
                    {(m.departure_date || "?").slice(0, 10)} →{" "}
                    {(m.return_date || "?").slice(0, 10)}
                  </td>
                  <td>
                    <span
                      className={`psf-staff__status psf-staff__status--${m.status}`}
                    >
                      {m.status}
                    </span>
                  </td>
                  <td>{m.is_publicly_visible ? "Yes" : "No"}</td>
                  <td>
                    <div className="tm-actions">
                      <button
                        type="button"
                        className="fabric-button fabric-button--ghost"
                        onClick={() => openEdit(m)}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className="fabric-button fabric-button--danger"
                        onClick={() => remove(m)}
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {items.length === 0 && (
                <tr>
                  <td colSpan={6} className="tm-empty">
                    No trade missions yet. Create the first one.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {form && (
        <div className="tm-modal" onClick={() => setForm(null)}>
          <div className="tm-modal__box" onClick={(e) => e.stopPropagation()}>
            <h2 className="tm-modal__title">
              {form.mission_id ? "Edit trade mission" : "New trade mission"}
            </h2>
            <form onSubmit={submit} className="tm-form">
              <div className="tm-grid">
                <div className="tm-field tm-col-2">
                  <label>Title *</label>
                  <input
                    className="fabric-input"
                    value={form.title_en}
                    onChange={(e) => set("title_en", e.target.value)}
                    required
                  />
                </div>

                <div className="tm-field">
                  <label>Mission code *</label>
                  <input
                    className="fabric-input"
                    value={form.mission_code}
                    onChange={(e) => set("mission_code", e.target.value)}
                    placeholder="e.g. TM-2026-KE"
                    disabled={!!form.mission_id}
                    required
                  />
                </div>
                <div className="tm-field">
                  <label>Slug *</label>
                  <input
                    className="fabric-input"
                    value={form.slug}
                    onChange={(e) => set("slug", e.target.value)}
                    disabled={!!form.mission_id}
                    required
                  />
                </div>

                <div className="tm-field">
                  <label>Destination country</label>
                  <input
                    className="fabric-input"
                    value={form.destination_country}
                    onChange={(e) => set("destination_country", e.target.value)}
                  />
                </div>
                <div className="tm-field">
                  <label>Destination city</label>
                  <input
                    className="fabric-input"
                    value={form.destination_city}
                    onChange={(e) => set("destination_city", e.target.value)}
                  />
                </div>

                <div className="tm-field">
                  <label>Departure date</label>
                  <input
                    type="date"
                    className="fabric-input"
                    value={form.departure_date}
                    onChange={(e) => set("departure_date", e.target.value)}
                  />
                </div>
                <div className="tm-field">
                  <label>Return date</label>
                  <input
                    type="date"
                    className="fabric-input"
                    value={form.return_date}
                    onChange={(e) => set("return_date", e.target.value)}
                  />
                </div>

                <div className="tm-field">
                  <label>Registration deadline</label>
                  <input
                    type="date"
                    className="fabric-input"
                    value={form.registration_deadline}
                    onChange={(e) =>
                      set("registration_deadline", e.target.value)
                    }
                  />
                </div>
                <div className="tm-field">
                  <label>Max participants</label>
                  <input
                    type="number"
                    min={1}
                    className="fabric-input"
                    value={form.max_participants}
                    onChange={(e) => set("max_participants", e.target.value)}
                  />
                </div>

                <div className="tm-field tm-col-2">
                  <label>Summary</label>
                  <input
                    className="fabric-input"
                    value={form.summary_en}
                    onChange={(e) => set("summary_en", e.target.value)}
                    placeholder="One line shown in listings"
                  />
                </div>

                <div className="tm-field tm-col-2">
                  <label>Description</label>
                  <textarea
                    className="fabric-input"
                    rows={5}
                    value={form.content_en}
                    onChange={(e) => set("content_en", e.target.value)}
                  />
                </div>

                <div className="tm-field tm-col-2">
                  <label>Registration link (optional)</label>
                  <input
                    className="fabric-input"
                    value={form.registration_url}
                    onChange={(e) => set("registration_url", e.target.value)}
                    placeholder="https://…  (leave blank to use built-in registration)"
                  />
                </div>

                <div className="tm-field">
                  <label>Status</label>
                  <select
                    className="fabric-input"
                    value={form.status}
                    onChange={(e) => set("status", e.target.value)}
                  >
                    <option value="draft">Draft</option>
                    <option value="open">Open for registration</option>
                    <option value="closed">Registration closed</option>
                    <option value="completed">Completed</option>
                    <option value="cancelled">Cancelled</option>
                  </select>
                </div>
              </div>

              <div className="tm-checks">
                <label className="tm-check">
                  <input
                    type="checkbox"
                    checked={form.is_publicly_visible}
                    onChange={(e) =>
                      set("is_publicly_visible", e.target.checked)
                    }
                  />
                  Visible on public site
                </label>
                <label className="tm-check">
                  <input
                    type="checkbox"
                    checked={form.is_featured}
                    onChange={(e) => set("is_featured", e.target.checked)}
                  />
                  Featured
                </label>
              </div>

              {error && (
                <div className="psf-auth__alert psf-auth__alert--error">
                  {error}
                </div>
              )}

              <div className="tm-form__actions">
                <button
                  type="button"
                  className="fabric-button fabric-button--ghost"
                  onClick={() => setForm(null)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="psf-auth__submit tm-save-btn"
                  disabled={saving}
                >
                  {saving ? "Saving…" : "Save mission"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
