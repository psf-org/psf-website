"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import Section from "@/components/common/Section";
import Container from "@/components/common/Container";
import Icon from "@/components/common/Icon";
import { SITE } from "@/config/site";
import { connectApi, saveIdentity } from "@/lib/connect";
import "../Connect.css";

const TYPES = [
  ["company", "Company"],
  ["individual", "Individual / entrepreneur"],
  ["cooperative", "Cooperative"],
  ["startup", "Startup"],
  ["institution", "Institution / NGO"],
  ["government", "Government body"],
];

const INTERESTS = [
  ["investment", "Open to investment"],
  ["distribution", "Looking for distributors"],
  ["export", "Exporting"],
  ["partnership", "Seeking partners"],
];

export default function ConnectRegisterPage() {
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
    website: "",
    email: "",
    linkedin: "",
    interests: [],
  });
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetch(
      `${(SITE.apiBase || "").replace(/\/$/, "")}/api/v1/public/connect/sectors`,
    )
      .then((r) => r.json())
      .then((d) => setSectors(Array.isArray(d) ? d : []))
      .catch(() => setSectors([]));
  }, []);

  function set(k, v) {
    setForm((f) => ({ ...f, [k]: v }));
  }

  function toggleInterest(value) {
    setForm((f) => ({
      ...f,
      interests: f.interests.includes(value)
        ? f.interests.filter((i) => i !== value)
        : [...f.interests, value],
    }));
  }

  async function submit(e) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const sector = sectors.find(
        (s) => String(s.sector_id) === String(form.sector_id),
      );
      const payload = {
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
        website: form.website.trim() || null,
        email: form.email.trim() || null,
        interests: form.interests,
        socials: form.linkedin.trim() ? { linkedin: form.linkedin.trim() } : {},
      };
      const res = await connectApi.register(payload);
      saveIdentity({
        manage_token: res.manage_token,
        profile_id: res.profile_id,
        display_name: payload.display_name,
      });
      setResult(res);
    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  }

  if (result) {
    return (
      <Section padding="default">
        <Container>
          <div className="ct-done">
            <Icon name="check" size={40} color="#059669" />
            <h1>Profile submitted</h1>
            <p>{result.message}</p>
            <div className="ct-done__link">
              <span>Your private management link — save it:</span>
              <code>
                {SITE.siteUrl || ""}
                {result.manage_url}
              </code>
            </div>
            <div className="ct-done__actions">
              <Link href={result.manage_url} className="ct-btn ct-btn--primary">
                Open my profile
              </Link>
              <Link href="/connect/browse" className="ct-btn ct-btn--outline">
                Browse businesses
              </Link>
            </div>
          </div>
        </Container>
      </Section>
    );
  }

  return (
    <Section padding="default">
      <Container>
        <div className="ct-reg">
          <header className="ct-reg__head">
            <h1>List your business</h1>
            <p>
              Join the directory so companies in Rwanda and abroad can find you
              and ask to meet. PSF reviews each profile before it goes live.
            </p>
          </header>

          <form onSubmit={submit} className="ct-form">
            <fieldset className="ct-fieldset">
              <legend>The essentials</legend>

              <label className="ct-field">
                <span>Business name *</span>
                <input
                  value={form.display_name}
                  onChange={(e) => set("display_name", e.target.value)}
                  required
                  maxLength={300}
                />
              </label>

              <div className="ct-field-row">
                <label className="ct-field">
                  <span>Type *</span>
                  <select
                    value={form.profile_type}
                    onChange={(e) => set("profile_type", e.target.value)}
                  >
                    {TYPES.map(([v, l]) => (
                      <option key={v} value={v}>
                        {l}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="ct-field">
                  <span>Sector *</span>
                  <select
                    value={form.sector_id}
                    onChange={(e) => set("sector_id", e.target.value)}
                    required
                  >
                    <option value="">Choose a sector</option>
                    {sectors.map((s) => (
                      <option key={s.sector_id} value={s.sector_id}>
                        {s.name_en}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="ct-field-row">
                <label className="ct-field">
                  <span>Country *</span>
                  <input
                    value={form.country}
                    onChange={(e) => set("country", e.target.value)}
                    required
                  />
                </label>
                <label className="ct-field">
                  <span>City</span>
                  <input
                    value={form.city}
                    onChange={(e) => set("city", e.target.value)}
                  />
                </label>
              </div>

              <div className="ct-field-row">
                <label className="ct-field">
                  <span>Contact person *</span>
                  <input
                    value={form.contact_name}
                    onChange={(e) => set("contact_name", e.target.value)}
                    required
                  />
                </label>
                <label className="ct-field">
                  <span>Phone *</span>
                  <input
                    value={form.phone}
                    onChange={(e) => set("phone", e.target.value)}
                    placeholder="+250 788 000 000"
                    required
                  />
                </label>
              </div>
              <p className="ct-note ct-note--small">
                We notify you by SMS when someone wants to meet — so the phone
                number matters more than anything else here.
              </p>
            </fieldset>

            <fieldset className="ct-fieldset">
              <legend>Help people find you (optional)</legend>

              <label className="ct-field">
                <span>One-line description</span>
                <input
                  value={form.tagline}
                  onChange={(e) => set("tagline", e.target.value)}
                  placeholder="e.g. Packaging manufacturer serving East Africa"
                  maxLength={300}
                />
              </label>

              <label className="ct-field">
                <span>What you offer</span>
                <textarea
                  rows={2}
                  value={form.offers_en}
                  onChange={(e) => set("offers_en", e.target.value)}
                  placeholder="Products or services you sell"
                />
              </label>

              <label className="ct-field">
                <span>What you're looking for</span>
                <textarea
                  rows={2}
                  value={form.seeks_en}
                  onChange={(e) => set("seeks_en", e.target.value)}
                  placeholder="Buyers, suppliers, investors, partners…"
                />
              </label>

              <div className="ct-field-row">
                <label className="ct-field">
                  <span>Website</span>
                  <input
                    value={form.website}
                    onChange={(e) => set("website", e.target.value)}
                    placeholder="www.example.rw"
                  />
                </label>
                <label className="ct-field">
                  <span>Email</span>
                  <input
                    type="email"
                    value={form.email}
                    onChange={(e) => set("email", e.target.value)}
                  />
                </label>
              </div>

              <label className="ct-field">
                <span>LinkedIn</span>
                <input
                  value={form.linkedin}
                  onChange={(e) => set("linkedin", e.target.value)}
                  placeholder="linkedin.com/company/…"
                />
              </label>

              <div className="ct-field">
                <span>I'm interested in</span>
                <div className="ct-chips">
                  {INTERESTS.map(([v, l]) => (
                    <button
                      key={v}
                      type="button"
                      className={`ct-chip ${form.interests.includes(v) ? "ct-chip--on" : ""}`}
                      onClick={() => toggleInterest(v)}
                    >
                      {l}
                    </button>
                  ))}
                </div>
              </div>
            </fieldset>

            {error && <div className="ct-error">{error}</div>}

            <div className="ct-form__actions">
              <Link href="/connect" className="ct-btn ct-btn--ghost">
                Cancel
              </Link>
              <button
                type="submit"
                className="ct-btn ct-btn--primary"
                disabled={saving}
              >
                {saving ? "Submitting…" : "Submit profile"}
              </button>
            </div>
          </form>
        </div>
      </Container>
    </Section>
  );
}
