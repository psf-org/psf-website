"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/lib/auth/context";
import { listPositions, createPosition } from "@/lib/reference/api";

export default function PositionsListPage() {
  const { accessToken } = useAuth();
  const [items, setItems] = useState([]);
  const [error, setError] = useState(null);
  const [filter, setFilter] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({
    position_code: "",
    position_name: "",
    position_acronym: "",
    hierarchy_level: 5,
    display_order: 0,
  });
  const [creating, setCreating] = useState(false);

  const load = useCallback(async () => {
    if (!accessToken) return;
    setError(null);
    try {
      setItems(await listPositions(accessToken, { status: filter }));
    } catch (e) {
      setError(e.body?.detail || e.message);
    }
  }, [accessToken, filter]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleCreate(e) {
    e.preventDefault();
    setError(null);
    setCreating(true);
    try {
      await createPosition(accessToken, {
        ...form,
        hierarchy_level: parseInt(form.hierarchy_level) || 5,
        display_order: parseInt(form.display_order) || 0,
      });
      setForm({
        position_code: "",
        position_name: "",
        position_acronym: "",
        hierarchy_level: 5,
        display_order: 0,
      });
      setShowCreate(false);
      await load();
    } catch (e) {
      setError(e.body?.detail || e.message);
    } finally {
      setCreating(false);
    }
  }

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
          <h1 className="psf-page__title">Positions</h1>
          <p className="psf-page__lead">
            {items.length} positions {filter && `(filtered: ${filter})`}.
          </p>
        </div>
        <div style={{ display: "flex", gap: "var(--fabric-space-2)" }}>
          <select
            className="fabric-input"
            style={{ width: "auto" }}
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          >
            <option value="">All statuses</option>
            <option value="Active">Active</option>
            <option value="Inactive">Inactive</option>
          </select>
          <button
            type="button"
            className="psf-auth__submit"
            style={{ maxWidth: "180px" }}
            onClick={() => setShowCreate((s) => !s)}
          >
            {showCreate ? "Cancel" : "+ New position"}
          </button>
        </div>
      </div>

      {error && (
        <div className="psf-auth__alert psf-auth__alert--error">{error}</div>
      )}

      {showCreate && (
        <section className="psf-profile__section">
          <h2 className="psf-profile__section-title">New position</h2>
          <form onSubmit={handleCreate}>
            <div className="psf-profile__grid">
              <div className="psf-profile__field">
                <label className="fabric-label">Code *</label>
                <input
                  className="fabric-input"
                  placeholder="PS103"
                  value={form.position_code}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      position_code: e.target.value.toUpperCase(),
                    })
                  }
                  required
                />
                <div className="psf-page__note">PS + 2-4 digits</div>
              </div>
              <div className="psf-profile__field">
                <label className="fabric-label">Name *</label>
                <input
                  className="fabric-input"
                  value={form.position_name}
                  onChange={(e) =>
                    setForm({ ...form, position_name: e.target.value })
                  }
                  required
                />
              </div>
              <div className="psf-profile__field">
                <label className="fabric-label">Acronym</label>
                <input
                  className="fabric-input"
                  value={form.position_acronym}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      position_acronym: e.target.value.toUpperCase(),
                    })
                  }
                />
              </div>
              <div className="psf-profile__field">
                <label className="fabric-label">Hierarchy level (1-10)</label>
                <input
                  type="number"
                  min="1"
                  max="10"
                  className="fabric-input"
                  value={form.hierarchy_level}
                  onChange={(e) =>
                    setForm({ ...form, hierarchy_level: e.target.value })
                  }
                />
                <div className="psf-page__note">1 = top, 10 = field</div>
              </div>
              <div className="psf-profile__field">
                <label className="fabric-label">Display order</label>
                <input
                  type="number"
                  min="0"
                  className="fabric-input"
                  value={form.display_order}
                  onChange={(e) =>
                    setForm({ ...form, display_order: e.target.value })
                  }
                />
              </div>
            </div>
            <div style={{ marginTop: "var(--fabric-space-3)" }}>
              <button
                type="submit"
                className="psf-auth__submit"
                disabled={creating}
                style={{ maxWidth: "200px" }}
              >
                {creating ? "Creating…" : "Create position"}
              </button>
            </div>
          </form>
        </section>
      )}

      <section className="psf-profile__section">
        <div className="psf-staff__table-wrap">
          <table className="psf-staff__table">
            <thead>
              <tr>
                <th>Code</th>
                <th>Name</th>
                <th>Acronym</th>
                <th>Level</th>
                <th>Order</th>
                <th>Status</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {items.map((p) => (
                <tr key={p.position_code}>
                  <td className="psf-staff__mono">
                    <Link
                      href={`/dashboard/positions/${p.position_code}`}
                      className="psf-staff__name-link"
                    >
                      {p.position_code}
                    </Link>
                  </td>
                  <td>{p.position_name}</td>
                  <td className="psf-staff__mono">
                    {p.position_acronym || "—"}
                  </td>
                  <td>{p.hierarchy_level}</td>
                  <td>{p.display_order}</td>
                  <td>
                    <span
                      className={`psf-staff__status psf-staff__status--${p.position_status === "Active" ? "active" : "inactive"}`}
                    >
                      {p.position_status.toLowerCase()}
                    </span>
                  </td>
                  <td>
                    <Link
                      href={`/dashboard/positions/${p.position_code}`}
                      className="psf-staff__row-action"
                    >
                      Edit
                    </Link>
                  </td>
                </tr>
              ))}
              {items.length === 0 && (
                <tr>
                  <td
                    colSpan={7}
                    style={{
                      textAlign: "center",
                      color: "var(--fabric-gray-500)",
                    }}
                  >
                    No positions.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
