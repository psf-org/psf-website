"use client";

import Link from "next/link";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth/context";
import { addProfile, getSectors } from "@/lib/connect/api";
import "../../connect.css";

const TYPES = [
  ["company", "Company"],
  ["individual", "Individual / entrepreneur"],
  ["cooperative", "Cooperative"],
  ["startup", "Startup"],
  ["institution", "Institution / NGO"],
  ["government", "Government body"],
];

export default function NewConnectProfilePage() {
  const { accessToken } = useAuth();
  const router = useRouter();
  const [sectors, setSectors] = useState([]);
  const [form, setForm] = useState({
    display_name: "",
    profile_type: "company",
    sector_id: "",
    country: "Rwanda",
    city: "",
    phone: "",
    contact_name: "",
    tagline: "",
    offers_en: "",
    seeks_en: "",
    email: "",
    website: "",
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (accessToken)
      getSectors(accessToken)
        .then(setSectors)
        .catch(() => {});
  }, [accessToken]);

  function set(k, v) {
    setForm((f) => ({ ...f, [k]: v }));
  }

  async function submit(e) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const sector = sectors.find(
        (s) => String(s.sector_id) === String(form.sector_id),
      );
      await addProfile(accessToken, {
        display_name: form.display_name.trim(),
        profile_type: form.profile_type,
        sector_id: form.sector_id ? Number(form.sector_id) : null,
        cluster: sector?.cluster || "unassigned",
        country: form.country.trim(),
        city: form.city.trim() || null,
        phone: form.phone.trim(),
        contact_name: form.contact_name.trim(),
        tagline: form.tagline.trim() || null,
        offers_en: form.offers_en.trim() || null,
        seeks_en: form.seeks_en.trim() || null,
        email: form.email.trim() || null,
        website: form.website.trim() || null,
      });
      router.push("/dashboard/connect/profiles");
    } catch (e) {
      setError(e.message);
      setSaving(false);
    }
  }

  return (
    <div className="psf-page">
      <div className="psf-page__header">
        <h1 className="psf-page__title">Add a business</h1>
        <p className="psf-page__lead">
          For registering someone in person — at the expo desk or the office.
          Profiles added here are verified immediately, since a staff member has
          met them.
        </p>
      </div>

      {error && (
        <div className="psf-auth__alert psf-auth__alert--error">{error}</div>
      )}

      <form onSubmit={submit}>
        <section className="psf-profile__section">
          <h2 className="psf-profile__section-title">The essentials</h2>
          <div className="psf-profile__grid">
            <div
              className="psf-profile__field"
              style={{ gridColumn: "1 / -1" }}
            >
              <label className="fabric-label">Business name *</label>
              <input
                className="fabric-input"
                value={form.display_name}
                onChange={(e) => set("display_name", e.target.value)}
                required
              />
            </div>
            <div className="psf-profile__field">
              <label className="fabric-label">Type *</label>
              <select
                className="fabric-input"
                value={form.profile_type}
                onChange={(e) => set("profile_type", e.target.value)}
              >
                {TYPES.map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </select>
            </div>
            <div className="psf-profile__field">
              <label className="fabric-label">Sector *</label>
              <select
                className="fabric-input"
                value={form.sector_id}
                onChange={(e) => set("sector_id", e.target.value)}
                required
              >
                <option value="">Choose…</option>
                {sectors.map((s) => (
                  <option key={s.sector_id} value={s.sector_id}>
                    {s.name_en}
                  </option>
                ))}
              </select>
            </div>
            <div className="psf-profile__field">
              <label className="fabric-label">Country *</label>
              <input
                className="fabric-input"
                value={form.country}
                onChange={(e) => set("country", e.target.value)}
                required
              />
            </div>
            <div className="psf-profile__field">
              <label className="fabric-label">City</label>
              <input
                className="fabric-input"
                value={form.city}
                onChange={(e) => set("city", e.target.value)}
              />
            </div>
            <div className="psf-profile__field">
              <label className="fabric-label">Contact person *</label>
              <input
                className="fabric-input"
                value={form.contact_name}
                onChange={(e) => set("contact_name", e.target.value)}
                required
              />
            </div>
            <div className="psf-profile__field">
              <label className="fabric-label">Phone *</label>
              <input
                className="fabric-input"
                value={form.phone}
                onChange={(e) => set("phone", e.target.value)}
                placeholder="+250 788 000 000"
                required
              />
              <div className="psf-page__note" style={{ marginTop: 4 }}>
                All notifications go by SMS — double-check this.
              </div>
            </div>
          </div>
        </section>

        <section className="psf-profile__section">
          <h2 className="psf-profile__section-title">Optional</h2>
          <div className="psf-profile__grid">
            <div
              className="psf-profile__field"
              style={{ gridColumn: "1 / -1" }}
            >
              <label className="fabric-label">One-line description</label>
              <input
                className="fabric-input"
                value={form.tagline}
                onChange={(e) => set("tagline", e.target.value)}
                maxLength={300}
              />
            </div>
            <div
              className="psf-profile__field"
              style={{ gridColumn: "1 / -1" }}
            >
              <label className="fabric-label">What they offer</label>
              <textarea
                className="fabric-input"
                rows={2}
                value={form.offers_en}
                onChange={(e) => set("offers_en", e.target.value)}
              />
            </div>
            <div
              className="psf-profile__field"
              style={{ gridColumn: "1 / -1" }}
            >
              <label className="fabric-label">What they're looking for</label>
              <textarea
                className="fabric-input"
                rows={2}
                value={form.seeks_en}
                onChange={(e) => set("seeks_en", e.target.value)}
              />
            </div>
            <div className="psf-profile__field">
              <label className="fabric-label">Email</label>
              <input
                className="fabric-input"
                type="email"
                value={form.email}
                onChange={(e) => set("email", e.target.value)}
              />
            </div>
            <div className="psf-profile__field">
              <label className="fabric-label">Website</label>
              <input
                className="fabric-input"
                value={form.website}
                onChange={(e) => set("website", e.target.value)}
              />
            </div>
          </div>
        </section>

        <div className="psf-profile__actions">
          <Link
            href="/dashboard/connect/profiles"
            className="fabric-button fabric-button--ghost"
          >
            Cancel
          </Link>
          <button
            type="submit"
            className="psf-auth__submit"
            disabled={saving}
            style={{ maxWidth: 200 }}
          >
            {saving ? "Adding…" : "Add business"}
          </button>
        </div>
      </form>
    </div>
  );
}
