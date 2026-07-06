"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth/context";
import { createBanner } from "@/lib/banners/api";

export default function NewBannerPage() {
  const router = useRouter();
  const { accessToken } = useAuth();

  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [titleEn, setTitleEn] = useState("");
  const [subtitleEn, setSubtitleEn] = useState("");
  const [placement, setPlacement] = useState("homepage_hero");
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState(null);
  const fileRef = useRef(null);

  function onPickImage(e) {
    const f = e.target.files?.[0];
    if (!f) return;
    setImageFile(f);
    setImagePreview(URL.createObjectURL(f));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!imageFile) {
      setError("Image is required.");
      return;
    }
    setError(null);
    setCreating(true);
    try {
      const created = await createBanner(accessToken, imageFile, {
        title_en: titleEn,
        subtitle_en: subtitleEn,
        placement,
      });

      router.push(`/dashboard/content/banners/${created.banner_id}`);
    } catch (e) {
      setError(e.body?.detail || e.message);
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="psf-page">
      <div className="psf-page__header">
        <h1 className="psf-page__title">New banner</h1>
        <p className="psf-page__lead">
          Upload a hero image, give it a title and subtitle in English. Other
          languages and the call-to-action can be added on the edit page after
          saving.
        </p>
      </div>

      {error && (
        <div className="psf-auth__alert psf-auth__alert--error">{error}</div>
      )}

      <form onSubmit={handleSubmit}>
        <section className="psf-profile__section">
          <h2 className="psf-profile__section-title">
            Image (required, 16:9 recommended)
          </h2>
          <div className="psf-cover">
            {imagePreview ? (
              <div className="psf-cover__preview">
                <img src={imagePreview} alt="preview" />
              </div>
            ) : (
              <div className="psf-cover__placeholder">
                <span>No image selected</span>
              </div>
            )}
            <div className="psf-cover__actions">
              <input
                ref={fileRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={onPickImage}
                style={{ display: "none" }}
              />
              <button
                type="button"
                className="fabric-button fabric-button--ghost"
                onClick={() => fileRef.current?.click()}
              >
                {imageFile ? "Replace image" : "Choose image"}
              </button>
              {imageFile && (
                <p
                  className="psf-page__note"
                  style={{ marginTop: "var(--fabric-space-2)" }}
                >
                  {imageFile.name} · {(imageFile.size / 1024 / 1024).toFixed(2)}{" "}
                  MB
                </p>
              )}
              <p className="psf-page__note">
                JPEG / PNG / WebP. Resized to 2400×1350 max while preserving
                aspect ratio.
              </p>
            </div>
          </div>
        </section>

        <section className="psf-profile__section">
          <h2 className="psf-profile__section-title">
            Title & subtitle (English)
          </h2>
          <div className="psf-profile__grid">
            <div
              className="psf-profile__field"
              style={{ gridColumn: "1 / -1" }}
            >
              <label className="fabric-label">Title (EN)</label>
              <input
                className="fabric-input"
                value={titleEn}
                onChange={(e) => setTitleEn(e.target.value)}
                placeholder="Optional — overlay text"
              />
            </div>
            <div
              className="psf-profile__field"
              style={{ gridColumn: "1 / -1" }}
            >
              <label className="fabric-label">Subtitle (EN)</label>
              <input
                className="fabric-input"
                value={subtitleEn}
                onChange={(e) => setSubtitleEn(e.target.value)}
                placeholder="Optional — short tagline"
              />
            </div>
          </div>
        </section>

        <section className="psf-profile__section">
          <h2 className="psf-profile__section-title">Placement</h2>
          <label className="psf-field">
            <span className="psf-field__label">Where this banner appears</span>
            <select
              className="psf-field__input"
              value={placement}
              onChange={(e) => setPlacement(e.target.value)}
            >
              <option value="homepage_hero">Homepage hero carousel</option>
            </select>
          </label>
        </section>

        <p
          className="psf-page__note"
          style={{ marginBottom: "var(--fabric-space-4)" }}
        >
          Kinyarwanda + French translations, alt text, call-to-action link, and
          display window (starts_at / ends_at) can be filled in after saving.
        </p>

        <div className="psf-profile__actions">
          <Link
            href="/dashboard/content/banners"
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
            {creating ? "Uploading…" : "Create banner"}
          </button>
        </div>
      </form>
    </div>
  );
}
