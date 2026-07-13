"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth/context";
import { createGallery } from "@/lib/galleries/api";
import MultilangInput from "@/components/forms/MultilangInput";

function slugify(s) {
  return (s || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 200);
}

export default function NewGalleryPage() {
  const router = useRouter();
  const { accessToken } = useAuth();
  const [title, setTitle] = useState({ en: "", rw: "", fr: "" });
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [description, setDescription] = useState({ en: "", rw: "", fr: "" });
  const [eventId, setEventId] = useState("");
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!slugTouched) setSlug(slugify(title.en));
  }, [title.en, slugTouched]);

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);
    setCreating(true);
    try {
      const created = await createGallery(accessToken, {
        slug,
        title_en: title.en,
        title_rw: title.rw || null,
        title_fr: title.fr || null,
        description_en: description.en || null,
        description_rw: description.rw || null,
        description_fr: description.fr || null,
        event_id: eventId ? parseInt(eventId, 10) : null,
      });
      router.push(`/dashboard/content/galleries/${created.gallery_id}`);
    } catch (e) {
      setError(e.body?.detail || e.message);
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="psf-page">
      <div className="psf-page__header">
        <h1 className="psf-page__title">New gallery</h1>
        <p className="psf-page__lead">
          Save as draft. Upload photos and publish from the edit page.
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
              onChange={(e) => {
                setSlugTouched(true);
                setSlug(e.target.value);
              }}
              required
            />
          </div>
        </section>

        <section className="psf-profile__section">
          <h2 className="psf-profile__section-title">Description</h2>
          <MultilangInput
            label="Description"
            type="textarea"
            rows={3}
            values={description}
            onChange={setDescription}
          />
        </section>

        <section className="psf-profile__section">
          <h2 className="psf-profile__section-title">
            Linked event (optional)
          </h2>
          <div className="psf-profile__field">
            <label className="fabric-label">Event ID</label>
            <input
              type="number"
              className="fabric-input"
              value={eventId}
              onChange={(e) => setEventId(e.target.value)}
              placeholder="Leave empty if not tied to a specific event"
            />
            <div className="psf-page__note">
              Look up the event ID from /dashboard/content/events. Galleries
              linked to events appear on that event's public page.
            </div>
          </div>
        </section>

        <div className="psf-profile__actions">
          <Link
            href="/dashboard/content/galleries"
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
