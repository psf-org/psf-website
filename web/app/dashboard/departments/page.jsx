"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/lib/auth/context";
import { listDepartments, createDepartment } from "@/lib/reference/api";

export default function DepartmentsListPage() {
  const { accessToken } = useAuth();
  const [items, setItems] = useState([]);
  const [error, setError] = useState(null);
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({
    department_code: "",
    department_name: "",
    department_acronym: "",
    display_order: 0,
  });
  const [creating, setCreating] = useState(false);

  const load = useCallback(async () => {
    if (!accessToken) return;
    setError(null);
    try {
      setItems(await listDepartments(accessToken));
    } catch (e) {
      setError(e.body?.detail || e.message);
    }
  }, [accessToken]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleCreate(e) {
    e.preventDefault();
    setError(null);
    setCreating(true);
    try {
      await createDepartment(accessToken, {
        ...form,
        display_order: parseInt(form.display_order) || 0,
      });
      setForm({
        department_code: "",
        department_name: "",
        department_acronym: "",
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
          <h1 className="psf-page__title">Departments</h1>
          <p className="psf-page__lead">{items.length} departments total.</p>
        </div>
        <button
          type="button"
          className="psf-auth__submit"
          style={{ maxWidth: "200px" }}
          onClick={() => setShowCreate((s) => !s)}
        >
          {showCreate ? "Cancel" : "+ New department"}
        </button>
      </div>

      {error && (
        <div
          className="psf-auth__alert psf-auth__alert--error"
          role="alert"
          style={{ marginBottom: "var(--fabric-space-4)" }}
        >
          {error}
        </div>
      )}

      {showCreate && (
        <section className="psf-profile__section">
          <h2 className="psf-profile__section-title">New department</h2>
          <form onSubmit={handleCreate}>
            <div className="psf-profile__grid">
              <div className="psf-profile__field">
                <label className="fabric-label">Code *</label>
                <input
                  className="fabric-input"
                  placeholder="DP08"
                  value={form.department_code}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      department_code: e.target.value.toUpperCase(),
                    })
                  }
                  required
                />
                <div className="psf-page__note">Format: DP + 2 digits</div>
              </div>
              <div className="psf-profile__field">
                <label className="fabric-label">Name *</label>
                <input
                  className="fabric-input"
                  value={form.department_name}
                  onChange={(e) =>
                    setForm({ ...form, department_name: e.target.value })
                  }
                  required
                />
              </div>
              <div className="psf-profile__field">
                <label className="fabric-label">Acronym *</label>
                <input
                  className="fabric-input"
                  placeholder="IT"
                  value={form.department_acronym}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      department_acronym: e.target.value.toUpperCase(),
                    })
                  }
                  required
                />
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
                {creating ? "Creating…" : "Create department"}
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
                <th>Order</th>
                <th>Status</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {items.map((d) => (
                <tr key={d.department_code}>
                  <td className="psf-staff__mono">
                    <Link
                      href={`/dashboard/departments/${d.department_code}`}
                      className="psf-staff__name-link"
                    >
                      {d.department_code}
                    </Link>
                  </td>
                  <td>{d.department_name}</td>
                  <td className="psf-staff__mono">{d.department_acronym}</td>
                  <td>{d.display_order}</td>
                  <td>
                    <span
                      className={`psf-staff__status psf-staff__status--${d.is_active ? "active" : "inactive"}`}
                    >
                      {d.is_active ? "active" : "inactive"}
                    </span>
                  </td>
                  <td>
                    <Link
                      href={`/dashboard/departments/${d.department_code}`}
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
                    colSpan={6}
                    style={{
                      textAlign: "center",
                      color: "var(--fabric-gray-500)",
                    }}
                  >
                    No departments yet.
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
