"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { useAuth } from "@/lib/auth/context";
import { EducationPanel, HrRecordPanel } from "@/components/people/HrPanels";
import {
  getStaffDetail,
  updateStaff,
  deactivateStaff,
  reactivateStaff,
  resetStaffPassword,
  setStaffPassword,
  sendSetupLink,
} from "@/lib/staff/api";
import { useLookups } from "@/lib/lookups/useLookups";
import "../staff-list.css";

function initials(name) {
  if (!name) return "?";
  const parts = name.trim().split(/\s+/).slice(0, 2);
  return parts.map((p) => p[0]?.toUpperCase() || "").join("") || "?";
}

export default function StaffEditPage() {
  const { user_id } = useParams();
  const { accessToken, user } = useAuth();

  const {
    roles,
    departments,
    positions,
    roleName,
    departmentName,
    positionName,
  } = useLookups();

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
      // Fallback splits full_name in case an older API build omits firstname/lastname
      const parts = (data.full_name || "").trim().split(/\s+/);

      setForm({
        firstname: data.firstname ?? parts[0] ?? "",
        lastname: data.lastname ?? parts.slice(1).join(" ") ?? "",
        email: data.email || "",
        telephone: data.telephone || "",
        role_code: data.role_code || "",
        department_code: data.department_code || "",
        position_code: data.position_code || "",
        join_date: data.join_date || "", // ← added this
        biography: data.biography || "",
        title_override: data.title_override || "",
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
      setStaff(await deactivateStaff(accessToken, user_id));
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
      setStaff(await reactivateStaff(accessToken, user_id));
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

  async function doSetPassword() {
    const pwd = prompt(`Type the new password for ${staff.full_name} (12+ characters).\n` +
      `They are not asked to change it, and their open sessions end now.`);
    if (!pwd) return;
    setActing(true);
    setError(null);
    setActionResult(null);
    try {
      await setStaffPassword(accessToken, user_id, pwd);
      setActionResult({ type: "password_set" });
    } catch (e) {
      setError(e.body?.detail || e.message);
    } finally {
      setActing(false);
    }
  }

  async function doSetupLink(sendSms) {
    if (!confirm(`Send ${staff.full_name} a one-time link to set a new password?\n\n` +
      `It works once, for 3 days, and cancels any older link. Their open sessions end when they use it.`)) return;
    setActing(true);
    setError(null);
    setActionResult(null);
    try {
      const it = await sendSetupLink(accessToken, user_id, sendSms);
      if (!it) throw new Error("This account cannot receive a link (inactive?)");
      setActionResult({ type: "setup_link", value: it });
    } catch (e) {
      setError(e.body?.detail || e.message);
    } finally {
      setActing(false);
    }
  }

  // the result box is at the top of a long page: bring it into view
  useEffect(() => {
    if (actionResult) window.scrollTo({ top: 0, behavior: "smooth" });
  }, [actionResult]);

  if (!staff || !form)
    return (
      <div className="psf-page">
        <p>Loading staff…</p>
      </div>
    );

  return (
    <div className="psf-page">
      <div className="psf-page__header">
        <div className="stafflist__person" style={{ gap: 16 }}>
          <div className="stafflist__avatar" style={{ width: 64, height: 64 }}>
            {staff.profile_photo_path ? (
              <img loading="lazy" decoding="async" src={staff.profile_photo_path} alt="" />
            ) : (
              <span style={{ fontSize: 20 }}>{initials(staff.full_name)}</span>
            )}
          </div>
          <div>
            <h1 className="psf-page__title" style={{ marginBottom: 4 }}>
              {staff.full_name}
            </h1>
            <p className="psf-page__lead" style={{ margin: 0 }}>
              <span
                className={`psf-staff__status psf-staff__status--${staff.status}`}
              >
                {staff.status}
              </span>
              {" · "}
              {positionName(staff.position_code)} ·{" "}
              {departmentName(staff.department_code)}
            </p>
            <p className="psf-page__note" style={{ marginTop: 2 }}>
              @{staff.username} · {staff.email}
            </p>
          </div>
        </div>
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
      {actionResult?.type === "password_set" && (
        <div className="psf-auth__alert psf-auth__alert--info" role="status" style={{ marginBottom: "var(--fabric-space-4)" }}>
          Password set for {staff.full_name}. Give it to them in person or by phone, never in a group chat.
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

      {actionResult?.type === "setup_link" && (
        <div className="psf-auth__alert psf-auth__alert--info staff-setup-link" role="status" style={{ marginBottom: "var(--fabric-space-4)" }}>
          <b>Set-password link for {staff.full_name}</b>
          <span>
            {actionResult.value.sms === "sent" ? `SMS sent to ${actionResult.value.phone}.`
              : (actionResult.value.sms || "").startsWith("not sent") ? "Not sent by SMS: copy it or send it by WhatsApp."
              : `SMS failed (${actionResult.value.sms}): copy it or send it by WhatsApp.`}{" "}
            Valid until {new Date(actionResult.value.expires_at).toLocaleString()}, works once.
          </span>
          <div className="staff-setup-link__row">
            <button type="button" className="fabric-button fabric-button--ghost" onClick={() => navigator.clipboard?.writeText(actionResult.value.url)}>Copy link</button>
            {actionResult.value.whatsapp_url && (
              <a className="fabric-button fabric-button--ghost" href={actionResult.value.whatsapp_url} target="_blank" rel="noopener noreferrer">Send by WhatsApp</a>
            )}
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
            <div className="psf-profile__field">
              <label className="fabric-label">Role</label>
              <select
                className="fabric-input"
                value={form.role_code}
                onChange={(e) => set("role_code", e.target.value)}
              >
                <option value="">— None —</option>
                {roles.map((r) => (
                  <option key={r.code} value={r.code}>
                    {r.label} ({r.code})
                  </option>
                ))}
              </select>
              <div className="psf-page__note" style={{ marginTop: 4 }}>
                Currently: <strong>{roleName(staff.role_code)}</strong>
              </div>
            </div>

            <div className="psf-profile__field">
              <label className="fabric-label">Department</label>
              <select
                className="fabric-input"
                value={form.department_code}
                onChange={(e) => set("department_code", e.target.value)}
              >
                <option value="">— None —</option>
                {departments.map((d) => (
                  <option key={d.code} value={d.code}>
                    {d.name} ({d.code})
                  </option>
                ))}
              </select>
              <div className="psf-page__note" style={{ marginTop: 4 }}>
                Currently:{" "}
                <strong>{departmentName(staff.department_code)}</strong>
              </div>
            </div>

            <div className="psf-profile__field">
              <label className="fabric-label">Position</label>
              <select
                className="fabric-input"
                value={form.position_code}
                onChange={(e) => set("position_code", e.target.value)}
              >
                <option value="">— None —</option>
                {positions.map((p) => (
                  <option key={p.code} value={p.code}>
                    {p.name} ({p.code})
                  </option>
                ))}
              </select>
              <div className="psf-page__note" style={{ marginTop: 4 }}>
                Currently: <strong>{positionName(staff.position_code)}</strong>
              </div>
            </div>
          </div>

          <div className="psf-profile__field">
            <label className="fabric-label">Join date</label>
            <input
              type="date"
              className="fabric-input"
              value={form.join_date || ""}
              onChange={(e) => set("join_date", e.target.value)}
            />
            <div className="psf-page__note" style={{ marginTop: 4 }}>
              Official start date — drives seniority and timeline.
            </div>
          </div>
        </section>

        <section className="psf-profile__section">
          <h2 className="psf-profile__section-title">Public presentation</h2>
          <Field
            label="Display title override"
            value={form.title_override}
            onChange={(v) => set("title_override", v)}
            fullWidth
            hint={`Temporary label shown publicly instead of the position name — e.g. "Acting Director of Advocacy". Leave empty to use "${positionName(
              staff.position_code,
            )}".`}
          />
          <Field
            label="Biography"
            type="textarea"
            value={form.biography}
            onChange={(v) => set("biography", v)}
            fullWidth
            hint="400–700 characters reads best on the public profile — 2 to 3 short paragraphs."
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
              Forgot their password? Send a set-password link: they choose a new one on
              their phone. Reset password and deactivate take effect immediately and
              revoke all of the user's active sessions.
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
              {user?.role_code === "R01" && (
                <button type="button" className="fabric-button fabric-button--ghost" disabled={acting} onClick={doSetPassword}
                  title="IT only: type the password yourself (no forced change while password changes are paused)">
                  Set password
                </button>
              )}
              {staff.status === "active" && (
                <>
                  <button type="button" className="fabric-button fabric-button--primary" disabled={acting} onClick={() => doSetupLink(true)}
                    title="Best when they forgot it: they choose their own password from their phone">
                    Send set-password link (SMS)
                  </button>
                  <button type="button" className="fabric-button fabric-button--ghost" disabled={acting} onClick={() => doSetupLink(false)}>
                    Make link only (WhatsApp)
                  </button>
                </>
              )}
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
      <HrRecordPanel userId={user_id} />
      <EducationPanel userId={user_id} />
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
