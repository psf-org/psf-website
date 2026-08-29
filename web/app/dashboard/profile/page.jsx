"use client";

import { useEffect, useState, useCallback } from "react";
import { useAuth } from "@/lib/auth/context";
import { getMyProfile, updateMyProfile } from "@/lib/profile/api";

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
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [ok, setOk] = useState(false);
  const [data, setData] = useState(null);
  const [form, setForm] = useState({ telephone: "", biography: "" });

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const d = await getMyProfile(accessToken);
      setData(d);
      setForm({
        telephone: d.telephone || "",
        biography: d.biography || "",
      });
    } catch (e) {
      setError(e?.body?.detail || "Could not load your profile.");
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setOk(false);
    try {
      const updated = await updateMyProfile(accessToken, {
        telephone: form.telephone || null,
        biography: form.biography || "",
      });
      setData(updated);
      setOk(true);
    } catch (e2) {
      setError(e2?.body?.detail || "Could not save changes.");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="psf-page">
        <p className="psf-page__note">Loading…</p>
      </div>
    );
  }

  const fullName = data ? `${data.firstname} ${data.lastname}` : "";

  return (
    <div className="psf-page">
      <header className="psf-page__head">
        <h1 className="psf-page__title">My Profile</h1>
        <p className="psf-page__sub">
          Update your contact details and biography. Assignment and dates are
          managed by HR.
        </p>
      </header>

      {error && (
        <div className="psf-alert psf-alert--error" role="alert">
          {error}
        </div>
      )}
      {ok && (
        <div className="psf-alert psf-alert--success" role="status">
          Profile updated.
        </div>
      )}

      {/* Read-only identity — HR-controlled */}
      <section className="psf-profile__section">
        <h2 className="psf-profile__section-title">Identity (read-only)</h2>
        <div className="psf-profile__grid">
          <div className="psf-profile__field">
            <label className="fabric-label">Full name</label>
            <div className="psf-profile__readonly">{fullName}</div>
          </div>
          <div className="psf-profile__field">
            <label className="fabric-label">Username</label>
            <div className="psf-profile__readonly">{data?.username}</div>
          </div>
          <div className="psf-profile__field">
            <label className="fabric-label">Email</label>
            <div className="psf-profile__readonly">{data?.email}</div>
          </div>
          <div className="psf-profile__field">
            <label className="fabric-label">Role</label>
            <div className="psf-profile__readonly">
              {data?.role_code || "—"}
            </div>
          </div>
          <div className="psf-profile__field">
            <label className="fabric-label">Department</label>
            <div className="psf-profile__readonly">
              {data?.department_code || "—"}
            </div>
          </div>
          <div className="psf-profile__field">
            <label className="fabric-label">Position</label>
            <div className="psf-profile__readonly">
              {data?.position_code || "—"}
            </div>
          </div>
          <div className="psf-profile__field">
            <label className="fabric-label">Join date</label>
            <div className="psf-profile__readonly">
              {fmtDate(data?.join_date)}
            </div>
          </div>
        </div>
      </section>

      {/* Editable */}
      <form onSubmit={handleSave} className="psf-profile__section">
        <h2 className="psf-profile__section-title">Editable details</h2>
        <div className="psf-profile__grid">
          <div className="psf-profile__field">
            <label className="fabric-label" htmlFor="tel">
              Telephone
            </label>
            <input
              id="tel"
              className="fabric-input"
              value={form.telephone}
              onChange={(e) => set("telephone", e.target.value)}
              placeholder="+2507XXXXXXXX"
              autoComplete="tel"
            />
          </div>
          <div className="psf-profile__field psf-profile__field--full">
            <label className="fabric-label" htmlFor="bio">
              Biography
            </label>
            <textarea
              id="bio"
              className="fabric-input psf-profile__textarea"
              rows={8}
              value={form.biography}
              onChange={(e) => set("biography", e.target.value)}
              placeholder="Write a short professional bio. Press Enter for new paragraphs — they are preserved on your public profile."
            />
            <div className="psf-page__note">
              Line breaks are kept on your public profile page.
            </div>
          </div>
        </div>
        <div className="psf-profile__actions">
          <button
            type="submit"
            className="psf-btn psf-btn--primary"
            disabled={saving}
          >
            {saving ? "Saving…" : "Save changes"}
          </button>
        </div>
      </form>
    </div>
  );
}
