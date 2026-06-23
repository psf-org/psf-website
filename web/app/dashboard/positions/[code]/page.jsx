"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { useAuth } from "@/lib/auth/context";
import {
  getPosition,
  updatePosition,
  togglePosition,
} from "@/lib/reference/api";

export default function PositionEditPage() {
  const { code } = useParams();
  const { accessToken } = useAuth();
  const [pos, setPos] = useState(null);
  const [form, setForm] = useState(null);
  const [error, setError] = useState(null);
  const [savedAt, setSavedAt] = useState(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (!accessToken) return;
    try {
      const data = await getPosition(accessToken, code);
      setPos(data);
      setForm({
        position_name: data.position_name,
        position_acronym: data.position_acronym,
        hierarchy_level: data.hierarchy_level,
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
      const updated = await updatePosition(accessToken, code, {
        ...form,
        hierarchy_level: parseInt(form.hierarchy_level) || 5,
        display_order: parseInt(form.display_order) || 0,
      });
      setPos(updated);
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
        pos.position_status === "Active"
          ? `Deactivate ${pos.position_name}?`
          : `Reactivate ${pos.position_name}?`,
      )
    )
      return;
    try {
      setPos(await togglePosition(accessToken, code));
    } catch (e) {
      setError(e.body?.detail || e.message);
    }
  }

  if (!pos || !form)
    return (
      <div className="psf-page">
        <p>Loading position…</p>
      </div>
    );

  return (
    <div className="psf-page">
      <div className="psf-page__header">
        <h1 className="psf-page__title">{pos.position_name}</h1>
        <p className="psf-page__lead">
          <span
            className={`psf-staff__status psf-staff__status--${pos.position_status === "Active" ? "active" : "inactive"}`}
          >
            {pos.position_status.toLowerCase()}
          </span>{" "}
          · code <span className="psf-staff__mono">{pos.position_code}</span> ·
          level {pos.hierarchy_level}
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
                {pos.position_code}
              </div>
            </div>
            <div className="psf-profile__field">
              <label className="fabric-label">Name</label>
              <input
                className="fabric-input"
                value={form.position_name}
                onChange={(e) =>
                  setForm({ ...form, position_name: e.target.value })
                }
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
            className={`fabric-button ${pos.position_status === "Active" ? "fabric-button--danger" : "fabric-button--ghost"}`}
            onClick={doToggle}
          >
            {pos.position_status === "Active"
              ? "Deactivate position"
              : "Reactivate position"}
          </button>
        </section>

        <div className="psf-profile__actions">
          <Link
            href="/dashboard/positions"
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
