"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth/context";
import { createPartner } from "@/lib/partners/api";

const CATEGORIES = [
  "platinum",
  "gold",
  "silver",
  "bronze",
  "media",
  "institutional",
  "standard",
];

function slugify(s) {
  return (s || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 200);
}

export default function NewPartnerPage() {
  const router = useRouter();
  const { accessToken } = useAuth();

  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [category, setCategory] = useState("standard");
  const [logoFile, setLogoFile] = useState(null);
  const [logoPreview, setLogoPreview] = useState(null);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState(null);
  const logoRef = useRef(null);

  function onName(v) {
    setName(v);
    if (!slugTouched) setSlug(slugify(v));
  }

  function onLogoPick(e) {
    const f = e.target.files?.[0];
    if (!f) return;
    setLogoFile(f);
    setLogoPreview(URL.createObjectURL(f));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);
    setCreating(true);
    try {
      const created = await createPartner(
        accessToken,
        { name, slug, category },
        logoFile,
      );
      router.push(`/dashboard/content/partners/${created.partner_id}`);
    } catch (e) {
      setError(e.body?.detail || e.message);
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="psf-page">
      <div className="psf-page__header">
        <h1 className="psf-page__title">New partner</h1>
        <p className="psf-page__lead">
          Add an organization to the public partners directory.
        </p>
      </div>

      {error && (
        <div className="psf-auth__alert psf-auth__alert--error">{error}</div>
      )}

      <form onSubmit={handleSubmit}>
        <section className="psf-profile__section">
          <h2 className="psf-profile__section-title">Identity</h2>
          <div className="psf-profile__grid">
            <div
              className="psf-profile__field"
              style={{ gridColumn: "1 / -1" }}
            >
              <label className="fabric-label">Organization name *</label>
              <input
                className="fabric-input"
                value={name}
                onChange={(e) => onName(e.target.value)}
                required
              />
            </div>
            <div className="psf-profile__field">
              <label className="fabric-label">Slug *</label>
              <input
                className="fabric-input"
                value={slug}
                onChange={(e) => {
                  setSlugTouched(true);
                  setSlug(e.target.value);
                }}
                required
              />
            </div>
            <div className="psf-profile__field">
              <label className="fabric-label">Category *</label>
              <select
                className="fabric-input"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                required
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </section>

        <section className="psf-profile__section">
          <h2 className="psf-profile__section-title">Logo (optional)</h2>
          <div
            className="psf-cover"
            style={{ gridTemplateColumns: "240px 1fr" }}
          >
            {logoPreview ? (
              <div
                className="psf-cover__preview"
                style={{
                  aspectRatio: "3 / 2",
                  background: "white",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  padding: "var(--fabric-space-3)",
                }}
              >
                <img
                  src={logoPreview}
                  alt="logo preview"
                  style={{
                    maxWidth: "100%",
                    maxHeight: "100%",
                    objectFit: "contain",
                  }}
                />
              </div>
            ) : (
              <div
                className="psf-cover__placeholder"
                style={{ aspectRatio: "3 / 2" }}
              >
                <span>No logo</span>
              </div>
            )}
            <div className="psf-cover__actions">
              <input
                ref={logoRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={onLogoPick}
                style={{ display: "none" }}
              />
              <button
                type="button"
                className="fabric-button fabric-button--ghost"
                onClick={() => logoRef.current?.click()}
              >
                {logoFile ? "Replace logo" : "Choose logo"}
              </button>
              <p className="psf-page__note">
                JPEG / PNG / WebP. Resized to 600×400 max. Transparent PNG with
                adequate padding works best.
              </p>
            </div>
          </div>
        </section>

        <div className="psf-profile__actions">
          <Link
            href="/dashboard/content/partners"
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
            {creating ? "Creating…" : "Create partner"}
          </button>
        </div>
      </form>
    </div>
  );
}
