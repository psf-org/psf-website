"use client";

import Link from "next/link";
import { useState } from "react";
import { useAuth } from "@/lib/auth/context";
import { createStaff } from "@/lib/staff/api";
import { useLookups } from "@/lib/lookups/useLookups";

function suggestUsername(first, last) {
  const f = (first || "").toLowerCase().replace(/[^a-z]/g, "");
  const l = (last || "").toLowerCase().replace(/[^a-z]/g, "");
  if (!f) return "";
  return l ? `${f}.${l}` : f;
}

export default function NewStaffPage() {
  const { accessToken } = useAuth();
  const { roles, departments, positions } = useLookups();

  const [form, setForm] = useState({
    username: "",
    firstname: "",
    lastname: "",
    email: "",
    telephone: "",
    gender: "unspecified",
    role_code: "",
    department_code: "",
    position_code: "",
    join_date: new Date().toISOString().slice(0, 10),
  });
  const [creating, setCreating] = useState(false);
  const [createdResult, setCreatedResult] = useState(null);
  const [error, setError] = useState(null);

  function set(k, v) {
    setForm((f) => {
      const next = { ...f, [k]: v };
      if (k === "firstname" || k === "lastname") {
        if (
          !f.username ||
          f.username === suggestUsername(f.firstname, f.lastname)
        ) {
          next.username = suggestUsername(
            k === "firstname" ? v : f.firstname,
            k === "lastname" ? v : f.lastname,
          );
        }
      }
      return next;
    });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);
    setCreating(true);
    try {
      setCreatedResult(await createStaff(accessToken, form));
    } catch (e) {
      setError(e.body?.detail || e.message);
    } finally {
      setCreating(false);
    }
  }

  if (createdResult) {
    return (
      <div className="psf-page">
        <div className="psf-page__header">
          <h1 className="psf-page__title">Staff created</h1>
        </div>
        <section className="psf-profile__section">
          <p>
            <strong>{createdResult.username}</strong> ({createdResult.email})
            has been created. Share the initial password with them through a
            secure channel. They will be required to change it on first login.
          </p>
          <div
            style={{
              margin: "var(--fabric-space-4) 0",
              padding: "var(--fabric-space-4)",
              background: "var(--fabric-gray-50)",
              borderRadius: "var(--fabric-radius)",
              fontFamily: "var(--fabric-font-mono)",
              fontSize: "var(--fabric-text-lg)",
              textAlign: "center",
              letterSpacing: "0.05em",
            }}
          >
            {createdResult.initial_password}
          </div>
          <p className="psf-page__note psf-page__note--warn">
            ⚠ This password is shown only once. Copy it now.
          </p>
          <div
            style={{
              display: "flex",
              gap: "var(--fabric-space-3)",
              marginTop: "var(--fabric-space-4)",
            }}
          >
            <Link
              href={`/dashboard/staff/${createdResult.user_id}`}
              className="psf-auth__submit"
              style={{ maxWidth: "200px" }}
            >
              Open profile
            </Link>
            <Link
              href="/dashboard/staff"
              className="fabric-button fabric-button--ghost"
            >
              Back to staff list
            </Link>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="psf-page">
      <div className="psf-page__header">
        <h1 className="psf-page__title">New staff</h1>
        <p className="psf-page__lead">
          Create a new PSF account. An initial password will be auto-generated;
          they will be required to change it on first login.
        </p>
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

      <form onSubmit={handleSubmit}>
        <section className="psf-profile__section">
          <h2 className="psf-profile__section-title">Personal</h2>
          <div className="psf-profile__grid">
            <Field
              label="First name"
              value={form.firstname}
              onChange={(v) => set("firstname", v)}
              required
            />
            <Field
              label="Last name"
              value={form.lastname}
              onChange={(v) => set("lastname", v)}
              required
            />
            <Field
              label="Gender"
              type="select"
              value={form.gender}
              onChange={(v) => set("gender", v)}
              options={[
                ["unspecified", "Prefer not to say"],
                ["male", "Male"],
                ["female", "Female"],
              ]}
            />
          </div>
        </section>

        <section className="psf-profile__section">
          <h2 className="psf-profile__section-title">Account</h2>
          <div className="psf-profile__grid">
            <Field
              label="Username"
              value={form.username}
              onChange={(v) => set("username", v)}
              required
              hint="lowercase, dots, underscores"
            />
            <Field
              label="Email"
              type="email"
              value={form.email}
              onChange={(v) => set("email", v)}
              required
            />
            <Field
              label="Telephone"
              value={form.telephone}
              onChange={(v) => set("telephone", v)}
              required
              hint="+250784..."
            />
          </div>
        </section>

        <section className="psf-profile__section">
          <h2 className="psf-profile__section-title">Role assignment</h2>
          <p
            className="psf-page__note"
            style={{ marginBottom: "var(--fabric-space-3)" }}
          >
            Role decides where they appear publicly:{" "}
            <strong>board_member</strong> → PSF Board ·{" "}
            <strong>executive_level</strong> / <strong>senior_manager</strong> →
            Management · everything else → Staff Members.
          </p>
          <div className="psf-profile__grid">
            <div className="psf-profile__field">
              <label className="fabric-label">Role *</label>
              <select
                className="fabric-input"
                value={form.role_code}
                onChange={(e) => set("role_code", e.target.value)}
                required
              >
                <option value="">— Select a role —</option>
                {roles.map((r) => (
                  <option key={r.code} value={r.code}>
                    {r.label} ({r.code})
                  </option>
                ))}
              </select>
            </div>

            <div className="psf-profile__field">
              <label className="fabric-label">Department *</label>
              <select
                className="fabric-input"
                value={form.department_code}
                onChange={(e) => set("department_code", e.target.value)}
                required
              >
                <option value="">— Select a department —</option>
                {departments.map((d) => (
                  <option key={d.code} value={d.code}>
                    {d.name} ({d.code})
                  </option>
                ))}
              </select>
            </div>

            <div className="psf-profile__field">
              <label className="fabric-label">Position *</label>
              <select
                className="fabric-input"
                value={form.position_code}
                onChange={(e) => set("position_code", e.target.value)}
                required
              >
                <option value="">— Select a position —</option>
                {positions.map((p) => (
                  <option key={p.code} value={p.code}>
                    {p.name} ({p.code})
                  </option>
                ))}
              </select>
            </div>

            <Field
              label="Join date"
              type="date"
              value={form.join_date}
              onChange={(v) => set("join_date", v)}
              required
            />

            <Field
              label="Initial password (optional)"
              value={form.initial_password || ""}
              onChange={(v) => set("initial_password", v)}
              hint="Leave blank to auto-generate a secure temporary password."
            />
          </div>
        </section>

        <div className="psf-profile__actions">
          <Link
            href="/dashboard/staff"
            className="fabric-button fabric-button--ghost"
          >
            Cancel
          </Link>
          <button
            type="submit"
            className="psf-auth__submit"
            disabled={creating}
            style={{ maxWidth: "200px" }}
          >
            {creating ? "Creating…" : "Create staff"}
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
  options,
  required,
  hint,
}) {
  return (
    <div className="psf-profile__field">
      <label className="fabric-label">
        {label}
        {required && " *"}
      </label>
      {type === "select" ? (
        <select
          className="fabric-input"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          required={required}
        >
          {options.map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </select>
      ) : (
        <input
          type={type}
          className="fabric-input"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          required={required}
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
