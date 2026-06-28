"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth/context";
import { createAnnouncement } from "@/lib/admin/announcements/api";
import {
  TYPE_LABELS,
  TYPE_DEFAULTS,
  LAYOUT_LABELS,
} from "@/lib/admin/announcements/labels";

export default function NewAnnouncementPage() {
  const router = useRouter();
  const { accessToken, user } = useAuth();
  const isSuperAdmin = user?.role_code === "R01";

  const [step, setStep] = useState(1);
  const [type, setType] = useState("commemoration");
  const [layout, setLayout] = useState("compact_3zone");
  const [form, setForm] = useState({
    title_en: "",
    title_rw: "",
    title_fr: "",
    subtitle_en: "",
    subtitle_rw: "",
    subtitle_fr: "",
    tagline_en: "",
    tagline_rw: "",
    tagline_fr: "",
    countdown_target_at: "",
    countdown_label_en: "DAYS LEFT",
    countdown_label_rw: "",
    countdown_label_fr: "",
    background_color: "#1a1a1a",
    text_color: "#ffffff",
    accent_color: "#f97316",
    cta_label_en: "",
    cta_label_rw: "",
    cta_label_fr: "",
    cta_url: "",
    cta_open_in_new_tab: false,
    starts_at: "",
    ends_at: "",
    requires_super_admin: false,
    display_order: 0,
  });
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState(null);

  function set(k, v) {
    setForm((f) => ({ ...f, [k]: v }));
  }

  function pickType(t) {
    setType(t);
    // Pre-fill defaults for the type
    const def = TYPE_DEFAULTS[t] || {};
    setForm((f) => ({
      ...f,
      background_color: def.background_color || f.background_color,
      text_color: def.text_color || f.text_color,
      accent_color: def.accent_color || f.accent_color,
      subtitle_en: def.subtitle_en || f.subtitle_en,
      countdown_label_en: def.countdown_label_en || f.countdown_label_en,
      requires_super_admin: t === "custom",
    }));
    setStep(2);
  }

  async function handleSubmit() {
    if (!form.starts_at || !form.ends_at) {
      setError("Visibility window is required.");
      return;
    }
    setError(null);
    setCreating(true);
    try {
      const payload = {
        ...form,
        announcement_type: type,
        layout_variant: layout,
        starts_at: new Date(form.starts_at).toISOString(),
        ends_at: new Date(form.ends_at).toISOString(),
        countdown_target_at: form.countdown_target_at
          ? new Date(form.countdown_target_at).toISOString()
          : null,
      };
      // Strip empty strings → null
      Object.keys(payload).forEach((k) => {
        if (payload[k] === "") payload[k] = null;
      });
      const created = await createAnnouncement(accessToken, payload);
      router.push(
        `/dashboard/content/announcements/${created.announcement_id}`,
      );
    } catch (e) {
      setError(e.body?.detail || e.message);
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="psf-page">
      <div className="psf-page__header">
        <h1 className="psf-page__title">New announcement</h1>
        <p className="psf-page__lead">
          Step {step} of 3 —{" "}
          {step === 1
            ? "Pick a type"
            : step === 2
              ? "Content & visibility"
              : "Review"}
        </p>
      </div>

      {error && (
        <div className="psf-auth__alert psf-auth__alert--error">{error}</div>
      )}

      {step === 1 && (
        <section className="psf-profile__section">
          <h2 className="psf-profile__section-title">Pick announcement type</h2>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))",
              gap: "var(--fabric-space-3)",
            }}
          >
            {Object.entries(TYPE_LABELS).map(([code, tl]) => {
              const disabled = code === "custom" && !isSuperAdmin;
              return (
                <button
                  key={code}
                  type="button"
                  disabled={disabled}
                  onClick={() => pickType(code)}
                  style={{
                    background: "white",
                    border: "2px solid var(--fabric-gray-200)",
                    borderRadius: "var(--fabric-radius-lg)",
                    padding: "var(--fabric-space-4)",
                    textAlign: "left",
                    cursor: disabled ? "not-allowed" : "pointer",
                    opacity: disabled ? 0.5 : 1,
                  }}
                >
                  <div style={{ fontSize: "2em" }}>{tl.icon}</div>
                  <div style={{ fontWeight: 700, marginTop: 8 }}>
                    {tl.display}
                  </div>
                  <div
                    style={{
                      fontSize: "0.85em",
                      color: "var(--fabric-gray-600)",
                      marginTop: 4,
                    }}
                  >
                    {tl.description}
                  </div>
                  {disabled && (
                    <div
                      style={{
                        fontSize: "0.75em",
                        color: "var(--fabric-red-600)",
                        marginTop: 8,
                      }}
                    >
                      🔒 Super admin only
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </section>
      )}

      {step === 2 && (
        <>
          <section className="psf-profile__section">
            <h2 className="psf-profile__section-title">Layout</h2>
            <div className="psf-profile__field">
              <select
                className="fabric-input"
                value={layout}
                onChange={(e) => setLayout(e.target.value)}
              >
                {Object.entries(LAYOUT_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
          </section>

          <section className="psf-profile__section">
            <h2 className="psf-profile__section-title">Content</h2>
            <div className="psf-profile__grid">
              <div
                className="psf-profile__field"
                style={{ gridColumn: "1 / -1" }}
              >
                <label className="fabric-label">Title (EN)</label>
                <input
                  className="fabric-input"
                  value={form.title_en}
                  onChange={(e) => set("title_en", e.target.value)}
                  placeholder="e.g. Kwibuka 32"
                />
              </div>
              <div className="psf-profile__field">
                <label className="fabric-label">Title (RW)</label>
                <input
                  className="fabric-input"
                  value={form.title_rw}
                  onChange={(e) => set("title_rw", e.target.value)}
                />
              </div>
              <div className="psf-profile__field">
                <label className="fabric-label">Title (FR)</label>
                <input
                  className="fabric-input"
                  value={form.title_fr}
                  onChange={(e) => set("title_fr", e.target.value)}
                />
              </div>
              <div
                className="psf-profile__field"
                style={{ gridColumn: "1 / -1" }}
              >
                <label className="fabric-label">Subtitle / slogan (EN)</label>
                <input
                  className="fabric-input"
                  value={form.subtitle_en}
                  onChange={(e) => set("subtitle_en", e.target.value)}
                  placeholder="e.g. REMEMBER · UNITE · RENEW"
                />
              </div>
              <div
                className="psf-profile__field"
                style={{ gridColumn: "1 / -1" }}
              >
                <label className="fabric-label">Tagline (EN)</label>
                <input
                  className="fabric-input"
                  value={form.tagline_en}
                  onChange={(e) => set("tagline_en", e.target.value)}
                  placeholder="e.g. Kwibuka Twiyubaka — Urumuri rw'icyizere"
                />
              </div>
            </div>
          </section>

          <section className="psf-profile__section">
            <h2 className="psf-profile__section-title">Countdown (optional)</h2>
            <div className="psf-profile__grid">
              <div className="psf-profile__field">
                <label className="fabric-label">Counts down to</label>
                <input
                  type="datetime-local"
                  className="fabric-input"
                  value={form.countdown_target_at}
                  onChange={(e) => set("countdown_target_at", e.target.value)}
                />
              </div>
              <div className="psf-profile__field">
                <label className="fabric-label">Label (EN)</label>
                <input
                  className="fabric-input"
                  value={form.countdown_label_en}
                  onChange={(e) => set("countdown_label_en", e.target.value)}
                />
              </div>
            </div>
          </section>

          <section className="psf-profile__section">
            <h2 className="psf-profile__section-title">Colors</h2>
            <div className="psf-profile__grid">
              <div className="psf-profile__field">
                <label className="fabric-label">Background</label>
                <input
                  type="color"
                  className="fabric-input"
                  value={form.background_color}
                  onChange={(e) => set("background_color", e.target.value)}
                />
              </div>
              <div className="psf-profile__field">
                <label className="fabric-label">Text</label>
                <input
                  type="color"
                  className="fabric-input"
                  value={form.text_color}
                  onChange={(e) => set("text_color", e.target.value)}
                />
              </div>
              <div className="psf-profile__field">
                <label className="fabric-label">Accent (countdown)</label>
                <input
                  type="color"
                  className="fabric-input"
                  value={form.accent_color}
                  onChange={(e) => set("accent_color", e.target.value)}
                />
              </div>
            </div>
          </section>

          <section className="psf-profile__section">
            <h2 className="psf-profile__section-title">
              Call-to-action link (optional)
            </h2>
            <div className="psf-profile__grid">
              <div className="psf-profile__field">
                <label className="fabric-label">Label (EN)</label>
                <input
                  className="fabric-input"
                  value={form.cta_label_en}
                  onChange={(e) => set("cta_label_en", e.target.value)}
                  placeholder="e.g. Renew now"
                />
              </div>
              <div className="psf-profile__field">
                <label className="fabric-label">URL</label>
                <input
                  type="url"
                  className="fabric-input"
                  value={form.cta_url}
                  onChange={(e) => set("cta_url", e.target.value)}
                  placeholder="https://…"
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
                    checked={form.cta_open_in_new_tab}
                    onChange={(e) =>
                      set("cta_open_in_new_tab", e.target.checked)
                    }
                  />
                  Open in new tab (target=_blank)
                </label>
              </div>
            </div>
          </section>

          <section className="psf-profile__section">
            <h2 className="psf-profile__section-title">Visibility window *</h2>
            <div className="psf-profile__grid">
              <div className="psf-profile__field">
                <label className="fabric-label">Starts at *</label>
                <input
                  type="datetime-local"
                  className="fabric-input"
                  value={form.starts_at}
                  onChange={(e) => set("starts_at", e.target.value)}
                  required
                />
              </div>
              <div className="psf-profile__field">
                <label className="fabric-label">Ends at *</label>
                <input
                  type="datetime-local"
                  className="fabric-input"
                  value={form.ends_at}
                  onChange={(e) => set("ends_at", e.target.value)}
                  required
                />
              </div>
              <div className="psf-profile__field">
                <label className="fabric-label">Display order</label>
                <input
                  type="number"
                  className="fabric-input"
                  value={form.display_order}
                  onChange={(e) =>
                    set("display_order", parseInt(e.target.value) || 0)
                  }
                />
                <div className="psf-page__note">
                  Lower numbers shown first when multiple are active
                </div>
              </div>
              {isSuperAdmin && (
                <div className="psf-profile__field">
                  <label
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "var(--fabric-space-2)",
                      cursor: "pointer",
                      marginTop: "1.5em",
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={form.requires_super_admin}
                      onChange={(e) =>
                        set("requires_super_admin", e.target.checked)
                      }
                    />
                    Super admin only (lock edits)
                  </label>
                </div>
              )}
            </div>
          </section>

          <div className="psf-profile__actions">
            <button
              type="button"
              className="fabric-button fabric-button--ghost"
              onClick={() => setStep(1)}
            >
              ← Back
            </button>
            <button
              type="button"
              className="psf-auth__submit"
              style={{ maxWidth: "200px" }}
              disabled={!form.starts_at || !form.ends_at}
              onClick={() => setStep(3)}
            >
              Next: Review →
            </button>
          </div>
        </>
      )}

      {step === 3 && (
        <>
          <section className="psf-profile__section">
            <h2 className="psf-profile__section-title">Preview</h2>
            <PreviewBar form={form} type={type} layout={layout} />
          </section>

          <div className="psf-profile__actions">
            <button
              type="button"
              className="fabric-button fabric-button--ghost"
              onClick={() => setStep(2)}
            >
              ← Edit
            </button>
            <button
              type="button"
              className="psf-auth__submit"
              disabled={creating}
              style={{ maxWidth: "200px" }}
              onClick={handleSubmit}
            >
              {creating ? "Creating…" : "Save as draft"}
            </button>
          </div>
        </>
      )}
    </div>
  );
}

function PreviewBar({ form, type, layout }) {
  const daysLeft = form.countdown_target_at
    ? Math.max(
        0,
        Math.ceil(
          (new Date(form.countdown_target_at) - new Date()) /
            (1000 * 60 * 60 * 24),
        ),
      )
    : null;

  if (layout === "compact_3zone") {
    return (
      <div
        style={{
          background: form.background_color,
          color: form.text_color,
          padding: "12px 24px",
          borderRadius: "var(--fabric-radius)",
          display: "grid",
          gridTemplateColumns: "auto 1fr auto 1fr auto",
          gap: "16px",
          alignItems: "center",
        }}
      >
        <span style={{ fontSize: "1.5em" }}>🕯️</span>
        <div>
          <div style={{ fontStyle: "italic", fontSize: "1.1em" }}>
            {form.title_en || "(title)"}
          </div>
          <div
            style={{ fontSize: "0.7em", letterSpacing: "0.1em", opacity: 0.85 }}
          >
            {form.subtitle_en || ""}
          </div>
        </div>
        {daysLeft !== null && (
          <div style={{ textAlign: "center" }}>
            <div
              style={{
                fontSize: "1.6em",
                fontWeight: 700,
                color: form.accent_color,
                lineHeight: 1,
              }}
            >
              {daysLeft}
            </div>
            <div
              style={{
                fontSize: "0.65em",
                letterSpacing: "0.15em",
                opacity: 0.85,
              }}
            >
              {form.countdown_label_en}
            </div>
          </div>
        )}
        <div
          style={{
            fontStyle: "italic",
            fontSize: "0.95em",
            opacity: 0.9,
            textAlign: "right",
          }}
        >
          {form.tagline_en || ""}
        </div>
        {form.cta_url && form.cta_label_en && (
          <a
            href="#"
            onClick={(e) => e.preventDefault()}
            style={{
              background: form.accent_color,
              color: form.text_color,
              padding: "4px 12px",
              borderRadius: 999,
              fontSize: "0.8em",
              fontWeight: 600,
            }}
          >
            {form.cta_label_en} →
          </a>
        )}
      </div>
    );
  }
  // marquee_headline
  return (
    <div
      style={{
        background: form.background_color,
        color: form.text_color,
        padding: "10px 24px",
        borderRadius: "var(--fabric-radius)",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: "16px",
      }}
    >
      <div style={{ fontWeight: 600 }}>
        🕯️ {form.title_en} {form.subtitle_en && <>· {form.subtitle_en}</>}
        {daysLeft !== null && (
          <>
            {" "}
            — {daysLeft} {form.countdown_label_en.toLowerCase()}
          </>
        )}
      </div>
      {form.cta_url && form.cta_label_en && (
        <a
          href="#"
          onClick={(e) => e.preventDefault()}
          style={{
            background: form.accent_color,
            color: form.text_color,
            padding: "4px 14px",
            borderRadius: 999,
            fontSize: "0.85em",
            fontWeight: 600,
          }}
        >
          {form.cta_label_en} →
        </a>
      )}
    </div>
  );
}
