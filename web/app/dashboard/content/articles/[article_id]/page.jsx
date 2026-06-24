"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { useAuth } from "@/lib/auth/context";
import {
  getArticle,
  updateArticle,
  changeArticleStatus,
  listArticleCategories,
} from "@/lib/articles/api";
import MultilangInput from "@/components/forms/MultilangInput";

const STATUS_VARIANT = {
  draft: "inactive",
  review: "suspended",
  published: "active",
  archived: "inactive",
};

export default function EditArticlePage() {
  const { article_id } = useParams();
  const { accessToken, user } = useAuth();

  const [article, setArticle] = useState(null);
  const [categories, setCategories] = useState([]);
  const [title, setTitle] = useState({ en: "", rw: "", fr: "" });
  const [slug, setSlug] = useState("");
  const [excerpt, setExcerpt] = useState({ en: "", rw: "", fr: "" });
  const [body, setBody] = useState({ en: "", rw: "", fr: "" });
  const [seoTitle, setSeoTitle] = useState({ en: "", rw: "", fr: "" });
  const [seoDesc, setSeoDesc] = useState({ en: "", rw: "", fr: "" });
  const [categoryId, setCategoryId] = useState("");
  const [tagsInput, setTagsInput] = useState("");
  const [isFeatured, setIsFeatured] = useState(false);
  const [aiIndexable, setAiIndexable] = useState(true);
  const [isPublicVisible, setIsPublicVisible] = useState(true);

  const [error, setError] = useState(null);
  const [savedAt, setSavedAt] = useState(null);
  const [saving, setSaving] = useState(false);
  const [transitioning, setTransitioning] = useState(false);

  const privs = user?.privileges || [];
  const canPublish = privs.includes("post_publish");
  const canArchive = privs.includes("post_delete");

  const load = useCallback(async () => {
    if (!accessToken) return;
    try {
      const data = await getArticle(accessToken, article_id);
      setArticle(data);
      setTitle({
        en: data.title_en,
        rw: data.title_rw || "",
        fr: data.title_fr || "",
      });
      setSlug(data.slug);
      setExcerpt({
        en: data.excerpt_en || "",
        rw: data.excerpt_rw || "",
        fr: data.excerpt_fr || "",
      });
      setBody({
        en: data.body_en,
        rw: data.body_rw || "",
        fr: data.body_fr || "",
      });
      setSeoTitle({
        en: data.seo_title_en || "",
        rw: data.seo_title_rw || "",
        fr: data.seo_title_fr || "",
      });
      setSeoDesc({
        en: data.seo_description_en || "",
        rw: data.seo_description_rw || "",
        fr: data.seo_description_fr || "",
      });
      setCategoryId(data.category_id || "");
      setTagsInput((data.tags || []).join(", "));
      setIsFeatured(data.is_featured);
      setAiIndexable(data.ai_indexable);
      setIsPublicVisible(data.is_public_visible);
    } catch (e) {
      setError(e.body?.detail || e.message);
    }
  }, [accessToken, article_id]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!accessToken) return;
    listArticleCategories(accessToken)
      .then(setCategories)
      .catch(() => {});
  }, [accessToken]);

  async function handleSave(e) {
    e.preventDefault();
    setError(null);
    setSavedAt(null);
    setSaving(true);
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
      const updated = await updateArticle(accessToken, article_id, payload);
      setArticle(updated);
      setSavedAt(new Date());
    } catch (e) {
      setError(e.body?.detail || e.message);
    } finally {
      setSaving(false);
    }
  }

  async function transitionTo(target) {
    if (!confirm(`Transition article to ${target}?`)) return;
    setTransitioning(true);
    setError(null);
    try {
      setArticle(await changeArticleStatus(accessToken, article_id, target));
    } catch (e) {
      setError(e.body?.detail || e.message);
    } finally {
      setTransitioning(false);
    }
  }

  if (!article)
    return (
      <div className="psf-page">
        <p>Loading article…</p>
      </div>
    );

  return (
    <div className="psf-page">
      <div className="psf-page__header">
        <h1 className="psf-page__title">{article.title_en}</h1>
        <p className="psf-page__lead">
          <span
            className={`psf-staff__status psf-staff__status--${STATUS_VARIANT[article.status]}`}
          >
            {article.status}
          </span>
          {" · "}
          <span className="psf-staff__mono">/{article.slug}</span>
          {article.published_at && (
            <>
              {" "}
              · Published {new Date(article.published_at).toLocaleDateString()}
            </>
          )}
        </p>
      </div>

      {error && (
        <div className="psf-auth__alert psf-auth__alert--error">{error}</div>
      )}
      {savedAt && (
        <div className="psf-auth__alert psf-auth__alert--info">
          Saved at {savedAt.toLocaleTimeString()}.
        </div>
      )}

      <form onSubmit={handleSave}>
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
            <label className="fabric-label">Slug</label>
            <input
              className="fabric-input"
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
            />
          </div>
        </section>

        <section className="psf-profile__section">
          <h2 className="psf-profile__section-title">Excerpt</h2>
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
            rows={12}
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
                value={tagsInput}
                onChange={(e) => setTagsInput(e.target.value)}
              />
            </div>
          </div>
        </section>

        <section className="psf-profile__section">
          <h2 className="psf-profile__section-title">SEO</h2>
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

        <section className="psf-profile__section">
          <h2 className="psf-profile__section-title">Publication workflow</h2>
          <p
            className="psf-page__note"
            style={{ marginBottom: "var(--fabric-space-3)" }}
          >
            Current status: <strong>{article.status}</strong>
          </p>
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: "var(--fabric-space-3)",
            }}
          >
            {article.status === "draft" && (
              <button
                type="button"
                className="fabric-button fabric-button--ghost"
                disabled={transitioning}
                onClick={() => transitionTo("review")}
              >
                Submit for review
              </button>
            )}
            {(article.status === "draft" || article.status === "review") &&
              canPublish && (
                <button
                  type="button"
                  className="psf-auth__submit"
                  style={{ maxWidth: "200px" }}
                  disabled={transitioning}
                  onClick={() => transitionTo("published")}
                >
                  Publish now
                </button>
              )}
            {article.status === "review" && (
              <button
                type="button"
                className="fabric-button fabric-button--ghost"
                disabled={transitioning}
                onClick={() => transitionTo("draft")}
              >
                Send back to draft
              </button>
            )}
            {article.status === "published" && (
              <button
                type="button"
                className="fabric-button fabric-button--ghost"
                disabled={transitioning}
                onClick={() => transitionTo("draft")}
              >
                Un-publish (back to draft)
              </button>
            )}
            {article.status !== "archived" && canArchive && (
              <button
                type="button"
                className="fabric-button fabric-button--danger"
                disabled={transitioning}
                onClick={() => transitionTo("archived")}
              >
                Archive
              </button>
            )}
          </div>
        </section>

        <div className="psf-profile__actions">
          <Link
            href="/dashboard/content/articles"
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
    </div>
  );
}
