"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth/context";
import {
  getStaffDetail,
  updateStaff,
  deactivateStaff,
  reactivateStaff,
  resetStaffPassword,
} from "@/lib/staff/api";

export default function StaffEditPage() {
  const { user_id } = useParams();
  const router = useRouter();
  const { accessToken, user } = useAuth();

  const [staff, setStaff] = useState(null);
  const [form, setForm] = useState(null);
  const [error, setError] = useState(null);
  const [savedAt, setSavedAt] = useState(null);
  const [saving, setSaving] = useState(false);
  const [acting, setActing] = useState(false);
  const [actionResult, setActionResult] = useState(null);

  const isSelf =
    user && staff && Number(user.user_id) === Number(staff.user_id);

  const load = useCallback(async () => {
    if (!accessToken) return;
    try {
      const data = await getStaffDetail(accessToken, user_id);
      setStaff(data);
      setForm({
        firstname: data.firstname || "",
        lastname: data.lastname || "",
        email: data.email || "",
        telephone: data.telephone || "",
        role_code: data.role_code || "",
        department_code: data.department_code || "",
        position_code: data.position_code || "",
        biography: data.biography || "",
        is_public_visible: data.is_public_visible || false,
        must_change_password: data.must_change_password || false,
      });
    } catch (e) {
      setError(e.body?.detail || e.message);
    }
  }, [accessToken, user_id]);

  useEffect(() => {
    load();
  }, [load]);

  function set(k, v) {
    setForm((f) => ({ ...f, [k]: v }));
  }

  async function handleSave(e) {
    e.preventDefault();
    setError(null);
    setSavedAt(null);
    setSaving(true);
    try {
      const updated = await updateStaff(accessToken, user_id, form);
      setStaff(updated);
      setSavedAt(new Date());
    } catch (e) {
      setError(e.body?.detail || e.message);
    } finally {
      setSaving(false);
    }
  }

  async function doDeactivate() {
    if (
      !confirm(
        `Deactivate ${staff.full_name}? All their sessions will be revoked.`,
      )
    )
      return;
    setActing(true);
    setError(null);
    setActionResult(null);
    try {
      const updated = await deactivateStaff(accessToken, user_id);
      setStaff(updated);
    } catch (e) {
      setError(e.body?.detail || e.message);
    } finally {
      setActing(false);
    }
  }

  async function doReactivate() {
    setActing(true);
    setError(null);
    setActionResult(null);
    try {
      const updated = await reactivateStaff(accessToken, user_id);
      setStaff(updated);
    } catch (e) {
      setError(e.body?.detail || e.message);
    } finally {
      setActing(false);
    }
  }

  async function doResetPassword() {
    if (
      !confirm(
        `Reset password for ${staff.full_name}?\n\n` +
          `A new temporary password will be displayed ONCE on the next screen.\n` +
          `Copy it before navigating away. ${staff.full_name} will be required to ` +
          `change it on next login, and all their active sessions will be revoked.`,
      )
    )
      return;

    setActing(true);
    setError(null);
    setActionResult(null);
    try {
      const res = await resetStaffPassword(accessToken, user_id);
      setActionResult({
        type: "password_reset",
        value: res.new_temporary_password,
      });
    } catch (e) {
      setError(e.body?.detail || e.message);
    } finally {
      setActing(false);
    }
  }

  if (!staff || !form)
    return (
      <div className="psf-page">
        <p>Loading staff…</p>
      </div>
    );

  return (
    <div className="psf-page">
      <div className="psf-page__header">
        <h1 className="psf-page__title">{staff.full_name}</h1>
        <p className="psf-page__lead">
          <span
            className={`psf-staff__status psf-staff__status--${staff.status}`}
          >
            {staff.status}
          </span>
          {" · "}@{staff.username} · {staff.email}
        </p>
      </div>

      {isSelf && (
        <div
          className="psf-auth__alert psf-auth__alert--info"
          role="status"
          style={{ marginBottom: "var(--fabric-space-4)" }}
        >
          You are viewing your own account. Account actions (deactivate, reset
          password) are unavailable on yourself — use{" "}
          <Link
            href="/dashboard/profile"
            style={{ color: "var(--fabric-green-700)", fontWeight: 600 }}
          >
            My Profile
          </Link>{" "}
          to edit personal details, or use the Change Password flow to update
          your password.
        </div>
      )}

      {error && (
        <div
          className="psf-auth__alert psf-auth__alert--error"
          role="alert"
          style={{ marginBottom: "var(--fabric-space-4)" }}
        >
          {error}
        </div>
      )}
      {savedAt && (
        <div
          className="psf-auth__alert psf-auth__alert--info"
          role="status"
          style={{ marginBottom: "var(--fabric-space-4)" }}
        >
          Saved at {savedAt.toLocaleTimeString()}.
        </div>
      )}
      {actionResult?.type === "password_reset" && (
        <div
          className="psf-auth__alert psf-auth__alert--info"
          role="status"
          style={{ marginBottom: "var(--fabric-space-4)" }}
        >
          <div style={{ marginBottom: "var(--fabric-space-2)" }}>
            New temporary password for {staff.full_name}:
          </div>
          <div
            style={{
              fontFamily: "var(--fabric-font-mono)",
              fontSize: "var(--fabric-text-lg)",
              padding: "var(--fabric-space-3)",
              background: "white",
              border: "2px solid var(--fabric-orange-500)",
              borderRadius: "var(--fabric-radius)",
              textAlign: "center",
              letterSpacing: "0.05em",
              fontWeight: 600,
            }}
          >
            {actionResult.value}
          </div>
          <div
            style={{ marginTop: "var(--fabric-space-2)", fontSize: "0.85em" }}
          >
            ⚠ This password is shown only once. Share it with {staff.full_name}{" "}
            via a secure channel. They must change it on next login.
          </div>
        </div>
      )}

      <form onSubmit={handleSave}>
        <section className="psf-profile__section">
          <h2 className="psf-profile__section-title">Identity</h2>
          <div className="psf-profile__grid">
            <Field
              label="First name"
              value={form.firstname}
              onChange={(v) => set("firstname", v)}
            />
            <Field
              label="Last name"
              value={form.lastname}
              onChange={(v) => set("lastname", v)}
            />
            <Field
              label="Email"
              type="email"
              value={form.email}
              onChange={(v) => set("email", v)}
            />
            <Field
              label="Telephone"
              value={form.telephone}
              onChange={(v) => set("telephone", v)}
            />
          </div>
        </section>

        <section className="psf-profile__section">
          <h2 className="psf-profile__section-title">Role assignment</h2>
          <p
            className="psf-page__note"
            style={{ marginBottom: "var(--fabric-space-3)" }}
          >
            Changing role, department, or position closes the current
            employment_timeline entry and opens a new one with today's date.
          </p>
          <div className="psf-profile__grid">
            <Field
              label="Role code"
              value={form.role_code}
              onChange={(v) => set("role_code", v.toUpperCase())}
            />
            <Field
              label="Department code"
              value={form.department_code}
              onChange={(v) => set("department_code", v.toUpperCase())}
            />
            <Field
              label="Position code"
              value={form.position_code}
              onChange={(v) => set("position_code", v.toUpperCase())}
            />
          </div>
        </section>

        <section className="psf-profile__section">
          <h2 className="psf-profile__section-title">Profile content</h2>
          <Field
            label="Biography"
            type="textarea"
            value={form.biography}
            onChange={(v) => set("biography", v)}
            fullWidth
          />
          <div
            style={{
              display: "flex",
              gap: "var(--fabric-space-4)",
              marginTop: "var(--fabric-space-3)",
              flexWrap: "wrap",
            }}
          >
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
                checked={form.is_public_visible}
                onChange={(e) => set("is_public_visible", e.target.checked)}
              />
              Show on public website
            </label>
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
                checked={form.must_change_password}
                onChange={(e) => set("must_change_password", e.target.checked)}
              />
              Force password change on next login
            </label>
          </div>
        </section>

        {!isSelf && (
          <section className="psf-profile__section">
            <h2 className="psf-profile__section-title">Account actions</h2>
            <p
              className="psf-page__note"
              style={{ marginBottom: "var(--fabric-space-3)" }}
            >
              Destructive actions take effect immediately. Reset password and
              deactivate revoke all of the user's active sessions.
            </p>
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: "var(--fabric-space-3)",
              }}
            >
              {staff.status === "active" ? (
                <button
                  type="button"
                  className="fabric-button fabric-button--danger"
                  disabled={acting}
                  onClick={doDeactivate}
                >
                  Deactivate account
                </button>
              ) : (
                <button
                  type="button"
                  className="fabric-button fabric-button--ghost"
                  disabled={acting}
                  onClick={doReactivate}
                >
                  Reactivate account
                </button>
              )}
              <button
                type="button"
                className="fabric-button fabric-button--ghost"
                disabled={acting}
                onClick={doResetPassword}
              >
                Reset password
              </button>
            </div>
          </section>
        )}

        <div className="psf-profile__actions">
          <Link
            href="/dashboard/staff"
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

function Field({
  label,
  value,
  onChange,
  type = "text",
  fullWidth = false,
  hint,
}) {
  const style = fullWidth ? { gridColumn: "1 / -1" } : {};
  return (
    <div className="psf-profile__field" style={style}>
      <label className="fabric-label">{label}</label>
      {type === "textarea" ? (
        <textarea
          className="fabric-input"
          rows={4}
          value={value || ""}
          onChange={(e) => onChange(e.target.value)}
        />
      ) : (
        <input
          type={type}
          className="fabric-input"
          value={value || ""}
          onChange={(e) => onChange(e.target.value)}
        />
      )}
      {hint && (
        <div
          className="psf-page__note"
          style={{ marginTop: "var(--fabric-space-1)" }}
        >
          {hint}
        </div>
      )}
    </div>
  );
}
