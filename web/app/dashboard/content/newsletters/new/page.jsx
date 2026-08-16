"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth/context";
import { createNewsletter } from "@/lib/newsletters/api";

function slugify(s) {
  return (s || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 200);
}

export default function NewNewsletterPage() {
  const router = useRouter();
  const { accessToken } = useAuth();
  const [titleEn, setTitleEn] = useState("");
  const [titleRw, setTitleRw] = useState("");
  const [titleFr, setTitleFr] = useState("");
  const [descEn, setDescEn] = useState("");
  const [descRw, setDescRw] = useState("");
  const [descFr, setDescFr] = useState("");
  const [publicationMonth, setPublicationMonth] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`;
  });
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [pdfFile, setPdfFile] = useState(null);
  const [isFeatured, setIsFeatured] = useState(false);
  const [aiIndexable, setAiIndexable] = useState(true);
  const [isPublicVisible, setIsPublicVisible] = useState(true);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState(null);
  const pdfRef = useRef(null);

  function onTitleEn(v) {
    setTitleEn(v);
    if (!slugTouched) setSlug(slugify(v));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!pdfFile) {
      setError("PDF file is required.");
      return;
    }
    setError(null);
    setCreating(true);
    try {
      const created = await createNewsletter(
        accessToken,
        {
          slug,
          title_en: titleEn,
          title_rw: titleRw,
          title_fr: titleFr,
          description_en: descEn,
          description_rw: descRw,
          description_fr: descFr,
          publication_month: publicationMonth,
          is_featured: isFeatured,
          ai_indexable: aiIndexable,
          is_public_visible: isPublicVisible,
        },
        pdfFile,
      );
      router.push(`/dashboard/content/newsletters/${created.newsletter_id}`);
    } catch (e) {
      setError(e.body?.detail || e.message);
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="psf-page">
      <div className="psf-page__header">
        <h1 className="psf-page__title">New newsletter</h1>
        <p className="psf-page__lead">
          Upload the PDF, fill in metadata, save as draft. Add a thumbnail and
          publish from the edit screen.
        </p>
      </div>

      {error && (
        <div className="psf-auth__alert psf-auth__alert--error">{error}</div>
      )}

      <form onSubmit={handleSubmit}>
        <section className="psf-profile__section">
          <h2 className="psf-profile__section-title">PDF document</h2>
          <input
            ref={pdfRef}
            type="file"
            accept="application/pdf"
            onChange={(e) => setPdfFile(e.target.files?.[0] || null)}
            required
          />
          {pdfFile && (
            <p
              className="psf-page__note"
              style={{ marginTop: "var(--fabric-space-2)" }}
            >
              {pdfFile.name} · {(pdfFile.size / 1024 / 1024).toFixed(2)} MB
            </p>
          )}
        </section>

        <section className="psf-profile__section">
          <h2 className="psf-profile__section-title">Title & slug</h2>
          <div className="psf-profile__grid">
            <div
              className="psf-profile__field"
              style={{ gridColumn: "1 / -1" }}
            >
              <label className="fabric-label">Title (EN) *</label>
              <input
                className="fabric-input"
                value={titleEn}
                onChange={(e) => onTitleEn(e.target.value)}
                required
              />
            </div>
            <div className="psf-profile__field">
              <label className="fabric-label">Title (RW)</label>
              <input
                className="fabric-input"
                value={titleRw}
                onChange={(e) => setTitleRw(e.target.value)}
              />
            </div>
            <div className="psf-profile__field">
              <label className="fabric-label">Title (FR)</label>
              <input
                className="fabric-input"
                value={titleFr}
                onChange={(e) => setTitleFr(e.target.value)}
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
              <label className="fabric-label">Publication month *</label>
              <input
                type="date"
                className="fabric-input"
                value={publicationMonth}
                onChange={(e) => setPublicationMonth(e.target.value)}
                required
              />
              <div className="psf-page__note">
                Day part is ignored — use the 1st of the month.
              </div>
            </div>
          </div>
        </section>

        <section className="psf-profile__section">
          <h2 className="psf-profile__section-title">Description</h2>
          <div className="psf-profile__grid">
            <div
              className="psf-profile__field"
              style={{ gridColumn: "1 / -1" }}
            >
              <label className="fabric-label">EN</label>
              <textarea
                className="fabric-input"
                rows={3}
                value={descEn}
                onChange={(e) => setDescEn(e.target.value)}
              />
            </div>
            <div className="psf-profile__field">
              <label className="fabric-label">RW</label>
              <textarea
                className="fabric-input"
                rows={3}
                value={descRw}
                onChange={(e) => setDescRw(e.target.value)}
              />
            </div>
            <div className="psf-profile__field">
              <label className="fabric-label">FR</label>
              <textarea
                className="fabric-input"
                rows={3}
                value={descFr}
                onChange={(e) => setDescFr(e.target.value)}
              />
            </div>
          </div>
        </section>

        <section className="psf-profile__section">
          <h2 className="psf-profile__section-title">Settings</h2>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "var(--fabric-space-3)",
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
                checked={isFeatured}
                onChange={(e) => setIsFeatured(e.target.checked)}
              />{" "}
              Featured (highlighted on public site)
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
                checked={aiIndexable}
                onChange={(e) => setAiIndexable(e.target.checked)}
              />{" "}
              AI/search engine indexable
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
                checked={isPublicVisible}
                onChange={(e) => setIsPublicVisible(e.target.checked)}
              />{" "}
              Visible to the public when published
            </label>
          </div>
        </section>

        <div className="psf-profile__actions">
          <Link
            href="/dashboard/content/newsletters"
            className="fabric-button fabric-button--ghost"
          >
            Cancel
          </Link>
          <button
            type="submit"
            className="psf-auth__submit"
            disabled={creating}
            style={{ maxWidth: "220px" }}
          >
            {creating ? "Uploading PDF…" : "Create as draft"}
          </button>
        </div>
      </form>
    </div>
  );
}
