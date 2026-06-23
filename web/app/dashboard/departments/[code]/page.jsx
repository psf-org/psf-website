"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { useAuth } from "@/lib/auth/context";
import {
  getDepartment,
  updateDepartment,
  toggleDepartment,
} from "@/lib/reference/api";

export default function DepartmentEditPage() {
  const { code } = useParams();
  const { accessToken } = useAuth();
  const [dept, setDept] = useState(null);
  const [form, setForm] = useState(null);
  const [error, setError] = useState(null);
  const [savedAt, setSavedAt] = useState(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (!accessToken) return;
    try {
      const data = await getDepartment(accessToken, code);
      setDept(data);
      setForm({
        department_name: data.department_name,
        department_acronym: data.department_acronym,
        display_order: data.display_order,
      });
    } catch (e) {
      setError(e.body?.detail || e.message);
    }
  }, [accessToken, code]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleSave(e) {
    e.preventDefault();
    setError(null);
    setSavedAt(null);
    setSaving(true);
    try {
      const updated = await updateDepartment(accessToken, code, {
        ...form,
        display_order: parseInt(form.display_order) || 0,
      });
      setDept(updated);
      setSavedAt(new Date());
    } catch (e) {
      setError(e.body?.detail || e.message);
    } finally {
      setSaving(false);
    }
  }

  async function doToggle() {
    if (
      !confirm(
        dept.is_active
          ? `Deactivate ${dept.department_name}?`
          : `Reactivate ${dept.department_name}?`,
      )
    )
      return;
    try {
      setDept(await toggleDepartment(accessToken, code));
    } catch (e) {
      setError(e.body?.detail || e.message);
    }
  }

  if (!dept || !form)
    return (
      <div className="psf-page">
        <p>Loading department…</p>
      </div>
    );

  return (
    <div className="psf-page">
      <div className="psf-page__header">
        <h1 className="psf-page__title">{dept.department_name}</h1>
        <p className="psf-page__lead">
          <span
            className={`psf-staff__status psf-staff__status--${dept.is_active ? "active" : "inactive"}`}
          >
            {dept.is_active ? "active" : "inactive"}
          </span>{" "}
          · code <span className="psf-staff__mono">{dept.department_code}</span>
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

      <form onSubmit={handleSave}>
        <section className="psf-profile__section">
          <h2 className="psf-profile__section-title">Details</h2>
          <div className="psf-profile__grid">
            <div className="psf-profile__field">
              <label className="fabric-label">Code (read-only)</label>
              <div className="psf-profile__field-readvalue">
                {dept.department_code}
              </div>
            </div>
            <div className="psf-profile__field">
              <label className="fabric-label">Name</label>
              <input
                className="fabric-input"
                value={form.department_name}
                onChange={(e) =>
                  setForm({ ...form, department_name: e.target.value })
                }
              />
            </div>
            <div className="psf-profile__field">
              <label className="fabric-label">Acronym</label>
              <input
                className="fabric-input"
                value={form.department_acronym}
                onChange={(e) =>
                  setForm({
                    ...form,
                    department_acronym: e.target.value.toUpperCase(),
                  })
                }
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
        </section>

        <section className="psf-profile__section">
          <h2 className="psf-profile__section-title">Status</h2>
          <button
            type="button"
            className={`fabric-button ${dept.is_active ? "fabric-button--danger" : "fabric-button--ghost"}`}
            onClick={doToggle}
          >
            {dept.is_active ? "Deactivate department" : "Reactivate department"}
          </button>
          <p
            className="psf-page__note"
            style={{ marginTop: "var(--fabric-space-2)" }}
          >
            Deactivated departments stay in the database (staff and timeline
            rows still reference them) but won't appear in active dropdowns.
          </p>
        </section>

        <div className="psf-profile__actions">
          <Link
            href="/dashboard/departments"
            className="fabric-button fabric-button--ghost"
          >
            Back to list
          </Link>
          <button
            type="submit"
            className="psf-auth__submit"
            disabled={saving}
            style={{ maxWidth: "200px" }}
          >
            {saving ? "Saving…" : "Save changes"}
          </button>
        </div>
      </form>
    </div>
  );
}
