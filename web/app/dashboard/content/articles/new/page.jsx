"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth/context";
import { createArticle, listArticleCategories } from "@/lib/articles/api";
import MultilangInput from "@/components/forms/MultilangInput";

function slugify(s) {
  return (s || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 200);
}

export default function NewArticlePage() {
  const router = useRouter();
  const { accessToken } = useAuth();

  const [categories, setCategories] = useState([]);
  const [title, setTitle] = useState({ en: "", rw: "", fr: "" });
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [excerpt, setExcerpt] = useState({ en: "", rw: "", fr: "" });
  const [body, setBody] = useState({ en: "", rw: "", fr: "" });
  const [seoTitle, setSeoTitle] = useState({ en: "", rw: "", fr: "" });
  const [seoDesc, setSeoDesc] = useState({ en: "", rw: "", fr: "" });
  const [categoryId, setCategoryId] = useState("");
  const [tagsInput, setTagsInput] = useState("");
  const [isFeatured, setIsFeatured] = useState(false);
  const [aiIndexable, setAiIndexable] = useState(true);
  const [isPublicVisible, setIsPublicVisible] = useState(true);

  const [creating, setCreating] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!accessToken) return;
    listArticleCategories(accessToken)
      .then(setCategories)
      .catch(() => {});
  }, [accessToken]);

  useEffect(() => {
    if (!slugTouched) setSlug(slugify(title.en));
  }, [title.en, slugTouched]);

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);
    setCreating(true);
    try {
      const payload = {
        slug,
        title_en: title.en,
        title_rw: title.rw || null,
        title_fr: title.fr || null,
        excerpt_en: excerpt.en || null,
        excerpt_rw: excerpt.rw || null,
        excerpt_fr: excerpt.fr || null,
        body_en: body.en,
        body_rw: body.rw || null,
        body_fr: body.fr || null,
        seo_title_en: seoTitle.en || null,
        seo_title_rw: seoTitle.rw || null,
        seo_title_fr: seoTitle.fr || null,
        seo_description_en: seoDesc.en || null,
        seo_description_rw: seoDesc.rw || null,
        seo_description_fr: seoDesc.fr || null,
        category_id: categoryId ? parseInt(categoryId) : null,
        tags: tagsInput
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean),
        is_featured: isFeatured,
        ai_indexable: aiIndexable,
        is_public_visible: isPublicVisible,
      };
      const created = await createArticle(accessToken, payload);
      router.push(`/dashboard/content/articles/${created.article_id}`);
    } catch (e) {
      setError(e.body?.detail || e.message);
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="psf-page">
      <div className="psf-page__header">
        <h1 className="psf-page__title">New article</h1>
        <p className="psf-page__lead">
          Saved as draft. Submit for review or publish from the edit page.
        </p>
      </div>

      {error && (
        <div className="psf-auth__alert psf-auth__alert--error">{error}</div>
      )}

      <form onSubmit={handleSubmit}>
        <section className="psf-profile__section">
          <h2 className="psf-profile__section-title">Title & slug</h2>
          <MultilangInput
            label="Title"
            values={title}
            onChange={setTitle}
            required
          />
          <div
            className="psf-profile__field"
            style={{ marginTop: "var(--fabric-space-3)" }}
          >
            <label className="fabric-label">Slug *</label>
            <input
              className="fabric-input"
              value={slug}
              placeholder="auto-generated from title-en"
              onChange={(e) => {
                setSlugTouched(true);
                setSlug(e.target.value);
              }}
              required
            />
            <div className="psf-page__note">
              lowercase letters, digits, hyphens only
            </div>
          </div>
        </section>

        <section className="psf-profile__section">
          <h2 className="psf-profile__section-title">
            Excerpt (short summary)
          </h2>
          <MultilangInput
            label="Excerpt"
            type="textarea"
            rows={2}
            values={excerpt}
            onChange={setExcerpt}
          />
        </section>

        <section className="psf-profile__section">
          <h2 className="psf-profile__section-title">Body</h2>
          <MultilangInput
            label="Body content"
            type="textarea"
            rows={10}
            values={body}
            onChange={setBody}
            required
          />
        </section>

        <section className="psf-profile__section">
          <h2 className="psf-profile__section-title">Categorization</h2>
          <div className="psf-profile__grid">
            <div className="psf-profile__field">
              <label className="fabric-label">Category</label>
              <select
                className="fabric-input"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
              >
                <option value="">— None —</option>
                {categories.map((c) => (
                  <option key={c.category_id} value={c.category_id}>
                    {c.name_en}
                  </option>
                ))}
              </select>
            </div>
            <div className="psf-profile__field">
              <label className="fabric-label">Tags</label>
              <input
                className="fabric-input"
                placeholder="e.g. exports, manufacturing, sme"
                value={tagsInput}
                onChange={(e) => setTagsInput(e.target.value)}
              />
              <div className="psf-page__note">comma-separated, lowercase</div>
            </div>
          </div>
        </section>

        <section className="psf-profile__section">
          <h2 className="psf-profile__section-title">SEO (optional)</h2>
          <MultilangInput
            label="SEO title"
            values={seoTitle}
            onChange={setSeoTitle}
          />
          <div style={{ marginTop: "var(--fabric-space-3)" }}>
            <MultilangInput
              label="SEO description"
              type="textarea"
              rows={2}
              values={seoDesc}
              onChange={setSeoDesc}
            />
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
              Featured article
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
              Allow AI/search engine indexing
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
            href="/dashboard/content/articles"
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
            {creating ? "Creating…" : "Create as draft"}
          </button>
        </div>
      </form>
    </div>
  );
}
