"use client";

import { useLookups } from "@/lib/lookups/useLookups";
import Link from "next/link";
import { useEffect, useState, useRef, useCallback } from "react";
import { useAuth } from "@/lib/auth/context";
import {
  getMyProfile,
  updateMyProfile,
  uploadMyAvatar,
} from "@/lib/profile/api";

function initials(firstname, lastname) {
  return ((firstname?.[0] || "") + (lastname?.[0] || "")).toUpperCase() || "?";
}

function fmtDate(d) {
  if (!d) return "—";
  try {
    return new Date(d).toLocaleDateString(undefined, {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  } catch {
    return d;
  }
}

export default function ProfilePage() {
  const { accessToken } = useAuth();
  const { roleName, departmentName, positionName } = useLookups();
  const [profile, setProfile] = useState(null);
  const [form, setForm] = useState(null);
  const [info, setInfo] = useState(null);
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState(null);
  const [error, setError] = useState(null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const fileInputRef = useRef(null);

  const load = useCallback(async () => {
    if (!accessToken) return;
    try {
      const data = await getMyProfile(accessToken);
      setProfile(data);
      setForm({
        firstname: data.firstname || "",
        lastname: data.lastname || "",
        biography: data.biography || "",
        telephone: data.telephone || "",
        gender: data.gender || "unspecified",
        preferred_locale: data.preferred_locale || "en",
      });
      setInfo({
        private_email: data.info?.private_email || "",
        phone_line2: data.info?.phone_line2 || "",
        birthday: data.info?.birthday || "",
        marital_status: data.info?.marital_status || "",
        address_line1: data.info?.address_line1 || "",
        address_line2: data.info?.address_line2 || "",
        city: data.info?.city || "",
        province: data.info?.province || "",
        country: data.info?.country || "Rwanda",
        emergency_contact_name: data.info?.emergency_contact_name || "",
        emergency_contact_phone: data.info?.emergency_contact_phone || "",
        emergency_contact_relationship:
          data.info?.emergency_contact_relationship || "",
        blood_type: data.info?.blood_type || "",
      });
    } catch (e) {
      setError(e.body?.detail || e.message);
    }
  }, [accessToken]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleSave(e) {
    e.preventDefault();
    setError(null);
    setSavedAt(null);
    setSaving(true);
    try {
      const cleanedInfo = {};
      Object.entries(info).forEach(([k, v]) => {
        if (v !== "" && v !== null && v !== undefined) cleanedInfo[k] = v;
      });
      const payload = { ...form, info: cleanedInfo };
      const updated = await updateMyProfile(accessToken, payload);
      setProfile(updated);
      setSavedAt(new Date());
    } catch (e) {
      setError(e.body?.detail || e.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleAvatarPick(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setUploadingAvatar(true);
    try {
      const result = await uploadMyAvatar(accessToken, file);
      setProfile((p) => ({
        ...p,
        profile_photo_path: result.profile_photo_path,
      }));
    } catch (e) {
      setError(e.body?.detail || e.message);
    } finally {
      setUploadingAvatar(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  if (!profile || !form) {
    return (
      <div className="psf-page">
        <p>Loading profile…</p>
      </div>
    );
  }

  return (
    <div className="psf-page">
      <div className="psf-page__header">
        <h1 className="psf-page__title">My Profile</h1>
        <p className="psf-page__lead">
          Manage your personal information. Identity fields (role, department,
          position, join date) are set by HR / Super Admin.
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
      {savedAt && (
        <div
          className="psf-auth__alert psf-auth__alert--info"
          role="status"
          style={{ marginBottom: "var(--fabric-space-4)" }}
        >
          Saved at {savedAt.toLocaleTimeString()}.
        </div>
      )}

      <form onSubmit={handleSave}>
        {/* 1 — Avatar */}
        <section className="psf-profile__section">
          <h2 className="psf-profile__section-title">Photo</h2>
          <div className="psf-profile__avatar-row">
            <div
              className="psf-profile__avatar"
              onClick={() => fileInputRef.current?.click()}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ")
                  fileInputRef.current?.click();
              }}
            >
              {profile.profile_photo_path ? (
                <img src={profile.profile_photo_path} alt="Avatar" />
              ) : (
                <div className="psf-profile__avatar-fallback">
                  {initials(profile.firstname, profile.lastname)}
                </div>
              )}
              <div className="psf-profile__avatar-hover" aria-hidden="true">
                {uploadingAvatar ? "Uploading…" : "Change photo"}
              </div>
            </div>
            <div className="psf-profile__avatar-actions">
              <div className="psf-profile__avatar-name">
                {profile.full_name}
              </div>
              <div className="psf-profile__avatar-meta">
                {positionName(profile.position_code)} ·{" "}
                {departmentName(profile.department_code)}
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleAvatarPick}
                style={{ display: "none" }}
              />
              <p className="psf-page__note">
                Click the photo to upload a new one. JPEG, PNG, or WebP. Max 5
                MB. Resized to 512×512 automatically.
              </p>
            </div>
          </div>
        </section>

        {/* 2 — Identity (read-only, HR-controlled) */}
        <section className="psf-profile__section">
          <h2 className="psf-profile__section-title">Identity (read-only)</h2>
          <div className="psf-profile__grid">
            <ReadField label="Username" value={profile.username} />
            <ReadField label="Email" value={profile.email} />
            <ReadField label="Role" value={roleName(profile.role_code)} />
            <ReadField
              label="Department"
              value={departmentName(profile.department_code)}
            />
            <ReadField
              label="Position"
              value={positionName(profile.position_code)}
            />
            <ReadField label="Status" value={profile.status} />
            <ReadField label="Join date" value={fmtDate(profile.join_date)} />
            <ReadField
              label="Last login"
              value={
                profile.last_login_at
                  ? new Date(profile.last_login_at).toLocaleString()
                  : "—"
              }
            />
          </div>
          <p
            className="psf-page__note"
            style={{ marginTop: "var(--fabric-space-3)" }}
          >
            Need your role, department, position, or join date changed? Contact
            HR / a Super Admin — these are managed from Staff Management.
          </p>
        </section>

        {/* 3 — Personal */}
        <section className="psf-profile__section">
          <h2 className="psf-profile__section-title">Personal</h2>
          <div className="psf-profile__grid">
            <FormField
              label="First name"
              value={form.firstname}
              onChange={(v) => setForm({ ...form, firstname: v })}
            />
            <FormField
              label="Last name"
              value={form.lastname}
              onChange={(v) => setForm({ ...form, lastname: v })}
            />
            <FormField
              label="Gender"
              type="select"
              value={form.gender}
              onChange={(v) => setForm({ ...form, gender: v })}
              options={[
                ["unspecified", "Prefer not to say"],
                ["male", "Male"],
                ["female", "Female"],
              ]}
            />
            <FormField
              label="Preferred language"
              type="select"
              value={form.preferred_locale}
              onChange={(v) => setForm({ ...form, preferred_locale: v })}
              options={[
                ["en", "English"],
                ["rw", "Kinyarwanda"],
                ["fr", "Français"],
              ]}
            />
            <FormField
              label="Birthday"
              type="date"
              value={info.birthday}
              onChange={(v) => setInfo({ ...info, birthday: v })}
            />
            <FormField
              label="Marital status"
              type="select"
              value={info.marital_status}
              onChange={(v) => setInfo({ ...info, marital_status: v })}
              options={[
                ["", "—"],
                ["single", "Single"],
                ["married", "Married"],
                ["divorced", "Divorced"],
                ["widowed", "Widowed"],
                ["prefer_not_say", "Prefer not to say"],
              ]}
            />
            <FormField
              label="Blood type"
              type="select"
              value={info.blood_type}
              onChange={(v) => setInfo({ ...info, blood_type: v })}
              options={[
                ["", "—"],
                ["A+", "A+"],
                ["A-", "A-"],
                ["B+", "B+"],
                ["B-", "B-"],
                ["AB+", "AB+"],
                ["AB-", "AB-"],
                ["O+", "O+"],
                ["O-", "O-"],
              ]}
            />
          </div>
          <FormField
            label="Biography"
            type="textarea"
            value={form.biography}
            onChange={(v) => setForm({ ...form, biography: v })}
            fullWidth
            hint="Press Enter for new paragraphs — line breaks are preserved on your public profile."
          />
        </section>

        {/* 4 — Contact */}
        <section className="psf-profile__section">
          <h2 className="psf-profile__section-title">Contact</h2>
          <div className="psf-profile__grid">
            <FormField
              label="Telephone (work)"
              value={form.telephone}
              onChange={(v) => setForm({ ...form, telephone: v })}
              hint="+250784...; 9–15 digits"
            />
            <FormField
              label="Private email"
              type="email"
              value={info.private_email}
              onChange={(v) => setInfo({ ...info, private_email: v })}
            />
            <FormField
              label="Phone (secondary)"
              value={info.phone_line2}
              onChange={(v) => setInfo({ ...info, phone_line2: v })}
            />
          </div>
        </section>

        {/* 5 — Address */}
        <section className="psf-profile__section">
          <h2 className="psf-profile__section-title">Address</h2>
          <div className="psf-profile__grid">
            <FormField
              label="Address line 1"
              value={info.address_line1}
              onChange={(v) => setInfo({ ...info, address_line1: v })}
              fullWidth
            />
            <FormField
              label="Address line 2"
              value={info.address_line2}
              onChange={(v) => setInfo({ ...info, address_line2: v })}
              fullWidth
            />
            <FormField
              label="City"
              value={info.city}
              onChange={(v) => setInfo({ ...info, city: v })}
            />
            <FormField
              label="Province"
              value={info.province}
              onChange={(v) => setInfo({ ...info, province: v })}
            />
            <FormField
              label="Country"
              value={info.country}
              onChange={(v) => setInfo({ ...info, country: v })}
            />
          </div>
        </section>

        {/* 6 — Emergency contact */}
        <section className="psf-profile__section">
          <h2 className="psf-profile__section-title">Emergency contact</h2>
          <div className="psf-profile__grid">
            <FormField
              label="Name"
              value={info.emergency_contact_name}
              onChange={(v) => setInfo({ ...info, emergency_contact_name: v })}
            />
            <FormField
              label="Phone"
              value={info.emergency_contact_phone}
              onChange={(v) => setInfo({ ...info, emergency_contact_phone: v })}
            />
            <FormField
              label="Relationship"
              value={info.emergency_contact_relationship}
              onChange={(v) =>
                setInfo({ ...info, emergency_contact_relationship: v })
              }
            />
          </div>
        </section>

        {/* 7 — Employment timeline (read-only history) */}
        <section className="psf-profile__section">
          <h2 className="psf-profile__section-title">Employment timeline</h2>
          {!profile.timeline || profile.timeline.length === 0 ? (
            <p className="psf-page__note">No timeline entries yet.</p>
          ) : (
            <ul className="psf-profile__timeline">
              {profile.timeline.map((t) => (
                <li key={t.timeline_id} className="psf-profile__timeline-item">
                  <div
                    className="psf-profile__timeline-dot"
                    aria-hidden="true"
                  />
                  <div className="psf-profile__timeline-body">
                    <div className="psf-profile__timeline-title">
                      {positionName(t.position_code)}
                    </div>
                    <div className="psf-profile__timeline-meta">
                      {departmentName(t.department_code)} ·{" "}
                      {roleName(t.role_code)} · {fmtDate(t.started_at)} →{" "}
                      {t.ended_at ? fmtDate(t.ended_at) : "present"}
                    </div>
                    {t.notes && (
                      <div className="psf-profile__timeline-notes">
                        {t.notes}
                      </div>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* 8 — Security */}
        <section className="psf-profile__section">
          <h2 className="psf-profile__section-title">Security</h2>
          <p
            className="psf-page__note"
            style={{ marginBottom: "var(--fabric-space-3)" }}
          >
            To change your password, use the secure password change flow.
          </p>
          <Link
            href="/login/change-password"
            className="fabric-button fabric-button--ghost"
          >
            Change password
          </Link>
        </section>

        <div className="psf-profile__actions">
          <button
            type="submit"
            className="psf-auth__submit"
            disabled={saving}
            style={{ maxWidth: "240px" }}
          >
            {saving ? "Saving…" : "Save changes"}
          </button>
        </div>
      </form>
    </div>
  );
}

function ReadField({ label, value }) {
  return (
    <div className="psf-profile__field">
      <div className="psf-profile__field-label">{label}</div>
      <div className="psf-profile__field-readvalue">{value || "—"}</div>
    </div>
  );
}

function FormField({
  label,
  value,
  onChange,
  type = "text",
  options,
  fullWidth = false,
  hint,
}) {
  const fieldStyle = fullWidth ? { gridColumn: "1 / -1" } : {};
  return (
    <div className="psf-profile__field" style={fieldStyle}>
      <label className="fabric-label">{label}</label>
      {type === "select" ? (
        <select
          className="fabric-input"
          value={value || ""}
          onChange={(e) => onChange(e.target.value)}
        >
          {options.map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </select>
      ) : type === "textarea" ? (
        <textarea
          className="fabric-input"
          rows={5}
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
