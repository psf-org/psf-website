"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth/context";
import { createEvent } from "@/lib/events/api";
import MultilangInput from "@/components/forms/MultilangInput";

function slugify(s) {
  return (s || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 200);
}

export default function NewEventPage() {
  const router = useRouter();
  const { accessToken } = useAuth();

  const [title, setTitle] = useState({ en: "", rw: "", fr: "" });
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [description, setDescription] = useState({ en: "", rw: "", fr: "" });
  const [locationName, setLocationName] = useState("");
  const [locationAddress, setLocationAddress] = useState("");
  const [startsAt, setStartsAt] = useState("");
  const [endsAt, setEndsAt] = useState("");
  const [isAllDay, setIsAllDay] = useState(false);
  const [registrationRequired, setRegistrationRequired] = useState(false);
  const [registrationUrl, setRegistrationUrl] = useState("");
  const [capacity, setCapacity] = useState("");
  const [isFeatured, setIsFeatured] = useState(false);
  const [aiIndexable, setAiIndexable] = useState(true);
  const [isPublicVisible, setIsPublicVisible] = useState(true);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState(null);
  const [eventType, setEventType] = useState("exhibition");
  const [series, setSeries] = useState("");

  useEffect(() => {
    if (!slugTouched) setSlug(slugify(title.en));
  }, [title.en, slugTouched]);

  async function handleSubmit(e) {
    e.preventDefault();
    if (!startsAt) {
      setError("Start date/time is required.");
      return;
    }
    setError(null);
    setCreating(true);
    try {
      const created = await createEvent(accessToken, {
        slug,
        title_en: title.en,
        title_rw: title.rw || null,
        title_fr: title.fr || null,
        event_type: eventType,
        series: series || null,
        description_en: description.en || null,
        description_rw: description.rw || null,
        description_fr: description.fr || null,
        location_name: locationName || null,
        location_address: locationAddress || null,
        starts_at: new Date(startsAt).toISOString(),
        ends_at: endsAt ? new Date(endsAt).toISOString() : null,
        is_all_day: isAllDay,
        registration_required: registrationRequired,
        registration_url: registrationUrl || null,
        attendee_capacity: capacity ? parseInt(capacity) : null,
        is_featured: isFeatured,
        ai_indexable: aiIndexable,
        is_public_visible: isPublicVisible,
      });

      router.push(`/dashboard/content/events/${created.event_id}`);
    } catch (e) {
      setError(e.body?.detail || e.message);
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="psf-page">
      <div className="psf-page__header">
        <h1 className="psf-page__title">New event</h1>
        <p className="psf-page__lead">
          Save as draft. Cover image and publishing happen on the edit page.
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
          <h2 className="psf-profile__section-title">Type & series</h2>
          <div className="psf-profile__grid">
            <div className="psf-profile__field">
              <label className="fabric-label">Event type *</label>
              <select
                className="fabric-input"
                value={eventType}
                onChange={(e) => setEventType(e.target.value)}
              >
                <option value="exhibition">Exhibition</option>
                <option value="ritf_expo">RITF Expo</option>
                <option value="gbf">GBF</option>
                <option value="conference">Conference</option>
                <option value="workshop">Workshop</option>
                <option value="webinar">Webinar</option>
                <option value="trade_mission">Trade Mission</option>
                <option value="ceremony">Ceremony</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div className="psf-profile__field">
              <label className="fabric-label">Series (optional)</label>
              <input
                className="fabric-input"
                value={series}
                onChange={(e) => setSeries(e.target.value)}
                placeholder="e.g. ritf-2026 (free text, groups related editions)"
              />
            </div>
          </div>
        </section>

        <section className="psf-profile__section">
          <h2 className="psf-profile__section-title">When *</h2>
          <div className="psf-profile__grid">
            <div className="psf-profile__field">
              <label className="fabric-label">Starts at *</label>
              <input
                type="datetime-local"
                className="fabric-input"
                value={startsAt}
                onChange={(e) => setStartsAt(e.target.value)}
                required
              />
            </div>
            <div className="psf-profile__field">
              <label className="fabric-label">Ends at</label>
              <input
                type="datetime-local"
                className="fabric-input"
                value={endsAt}
                onChange={(e) => setEndsAt(e.target.value)}
              />
            </div>
            <div
              className="psf-profile__field"
              style={{ gridColumn: "1 / -1" }}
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
                  checked={isAllDay}
                  onChange={(e) => setIsAllDay(e.target.checked)}
                />{" "}
                All-day event
              </label>
            </div>
          </div>
        </section>

        <section className="psf-profile__section">
          <h2 className="psf-profile__section-title">Where</h2>
          <div className="psf-profile__grid">
            <div
              className="psf-profile__field"
              style={{ gridColumn: "1 / -1" }}
            >
              <label className="fabric-label">Venue / location name</label>
              <input
                className="fabric-input"
                value={locationName}
                onChange={(e) => setLocationName(e.target.value)}
                placeholder="e.g. Kigali Convention Centre"
              />
            </div>
            <div
              className="psf-profile__field"
              style={{ gridColumn: "1 / -1" }}
            >
              <label className="fabric-label">Address</label>
              <input
                className="fabric-input"
                value={locationAddress}
                onChange={(e) => setLocationAddress(e.target.value)}
                placeholder="Optional — full street address"
              />
            </div>
          </div>
        </section>

        <section className="psf-profile__section">
          <h2 className="psf-profile__section-title">Description</h2>
          <MultilangInput
            label="Description"
            type="textarea"
            rows={5}
            values={description}
            onChange={setDescription}
          />
        </section>

        <section className="psf-profile__section">
          <h2 className="psf-profile__section-title">Registration</h2>
          <label
            style={{
              display: "flex",
              alignItems: "center",
              gap: "var(--fabric-space-2)",
              cursor: "pointer",
              marginBottom: "var(--fabric-space-3)",
            }}
          >
            <input
              type="checkbox"
              checked={registrationRequired}
              onChange={(e) => setRegistrationRequired(e.target.checked)}
            />{" "}
            Registration required
          </label>
          {registrationRequired && (
            <div className="psf-profile__grid">
              <div className="psf-profile__field">
                <label className="fabric-label">Registration URL</label>
                <input
                  type="url"
                  className="fabric-input"
                  value={registrationUrl}
                  onChange={(e) => setRegistrationUrl(e.target.value)}
                  placeholder="https://forms.example.com/..."
                />
              </div>
              <div className="psf-profile__field">
                <label className="fabric-label">Attendee capacity</label>
                <input
                  type="number"
                  min="1"
                  className="fabric-input"
                  value={capacity}
                  onChange={(e) => setCapacity(e.target.value)}
                />
              </div>
            </div>
          )}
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
              Featured event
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
            href="/dashboard/content/events"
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
