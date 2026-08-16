"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth/context";
import {
  previewSmsCampaign,
  createSmsCampaign,
  sendSmsCampaign,
} from "@/lib/admin/sms/api";

export default function NewSmsCampaignPage() {
  const router = useRouter();
  const { accessToken } = useAuth();

  const [step, setStep] = useState(1);
  const [name, setName] = useState("");
  const [messageBody, setMessageBody] = useState("");
  const [phonesRaw, setPhonesRaw] = useState("");
  const [preview, setPreview] = useState(null);
  const [creating, setCreating] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState(null);
  const [createdId, setCreatedId] = useState(null);

  async function handlePreview() {
    setError(null);
    try {
      const p = await previewSmsCampaign(accessToken, {
        name: name || "preview",
        message_body: messageBody,
        phone_numbers_raw: phonesRaw,
      });
      setPreview(p);
      setStep(3);
    } catch (e) {
      setError(e.body?.detail || e.message);
    }
  }

  async function handleCreateAndSend() {
    if (
      !confirm(
        `Send ${preview.valid_count} SMS messages for an estimated cost of ${preview.estimated_cost_rwf} RWF? This cannot be undone.`,
      )
    )
      return;
    setError(null);
    setCreating(true);
    try {
      const created = await createSmsCampaign(accessToken, {
        name,
        message_body: messageBody,
        phone_numbers_raw: phonesRaw,
      });
      setCreatedId(created.campaign_id);
      setSending(true);
      const sent = await sendSmsCampaign(accessToken, created.campaign_id);
      router.push(`/dashboard/sms/${sent.campaign_id}`);
    } catch (e) {
      setError(e.body?.detail || e.message);
      setCreating(false);
      setSending(false);
    }
  }

  async function handleSaveDraft() {
    setError(null);
    setCreating(true);
    try {
      const created = await createSmsCampaign(accessToken, {
        name,
        message_body: messageBody,
        phone_numbers_raw: phonesRaw,
      });
      router.push(`/dashboard/sms/${created.campaign_id}`);
    } catch (e) {
      setError(e.body?.detail || e.message);
      setCreating(false);
    }
  }

  return (
    <div className="psf-page">
      <div className="psf-page__header">
        <h1 className="psf-page__title">New SMS campaign</h1>
        <p className="psf-page__lead">
          Step {step} of 3 —{" "}
          {step === 1
            ? "Draft your message"
            : step === 2
              ? "Paste recipient numbers"
              : "Review and send"}
        </p>
      </div>

      {error && (
        <div className="psf-auth__alert psf-auth__alert--error">{error}</div>
      )}

      {step === 1 && (
        <section className="psf-profile__section">
          <h2 className="psf-profile__section-title">Step 1 — Draft message</h2>
          <div className="psf-profile__field">
            <label className="fabric-label">
              Campaign name (internal label) *
            </label>
            <input
              className="fabric-input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Expo June 2026 reminder"
              required
            />
          </div>

          <div
            className="psf-profile__field"
            style={{ marginTop: "var(--fabric-space-3)" }}
          >
            <label className="fabric-label">Message body *</label>
            <textarea
              className="fabric-input"
              rows={6}
              value={messageBody}
              onChange={(e) => setMessageBody(e.target.value)}
              placeholder="Type your SMS message here. 160 chars = 1 segment (GSM). 70 chars if it contains emoji or non-Latin characters."
              required
            />
            <div className="psf-page__note">
              {messageBody.length} chars · approx{" "}
              {messageBody.length === 0
                ? 0
                : /^[\x00-\x7F\u00A0-\u00FF]*$/.test(messageBody)
                  ? Math.ceil(
                      messageBody.length /
                        (messageBody.length <= 160 ? 160 : 153),
                    )
                  : Math.ceil(
                      messageBody.length / (messageBody.length <= 70 ? 70 : 67),
                    )}{" "}
              segment(s)
            </div>
          </div>

          <div
            className="psf-profile__actions"
            style={{ marginTop: "var(--fabric-space-4)" }}
          >
            <Link
              href="/dashboard/sms"
              className="fabric-button fabric-button--ghost"
            >
              Cancel
            </Link>
            <button
              type="button"
              className="psf-auth__submit"
              style={{ maxWidth: "200px" }}
              disabled={!name || messageBody.length < 2}
              onClick={() => setStep(2)}
            >
              Next: Recipients →
            </button>
          </div>
        </section>
      )}

      {step === 2 && (
        <section className="psf-profile__section">
          <h2 className="psf-profile__section-title">
            Step 2 — Paste recipient phone numbers
          </h2>
          <div className="psf-profile__field">
            <label className="fabric-label">Phone numbers *</label>
            <textarea
              className="fabric-input"
              rows={12}
              value={phonesRaw}
              onChange={(e) => setPhonesRaw(e.target.value)}
              placeholder="Paste phone numbers — one per line, or comma/space separated. Examples:&#10;0788123456&#10;+250788234567&#10;788345678, 0789456789"
              required
              style={{
                fontFamily: "var(--fabric-font-mono)",
                fontSize: "0.9rem",
              }}
            />
            <div className="psf-page__note">
              Accepts: <code>0788…</code>, <code>+250788…</code>,{" "}
              <code>250788…</code>, <code>788…</code>. Only Rwandan mobile
              numbers (072 / 073 / 078 / 079 prefixes). Invalid entries are
              flagged in preview.
            </div>
          </div>

          <div
            className="psf-profile__actions"
            style={{ marginTop: "var(--fabric-space-4)" }}
          >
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
              disabled={phonesRaw.trim().length < 9}
              onClick={handlePreview}
            >
              Next: Preview →
            </button>
          </div>
        </section>
      )}

      {step === 3 && preview && (
        <>
          <section className="psf-profile__section">
            <h2 className="psf-profile__section-title">Step 3 — Review</h2>

            <div className="psf-profile__grid">
              <div className="psf-profile__field">
                <div className="psf-page__note" style={{ fontSize: "0.75em" }}>
                  CAMPAIGN
                </div>
                <div style={{ fontWeight: 600 }}>{name}</div>
              </div>
              <div className="psf-profile__field">
                <div className="psf-page__note" style={{ fontSize: "0.75em" }}>
                  SEGMENTS PER MESSAGE
                </div>
                <div style={{ fontWeight: 600 }}>
                  {preview.segment_count}{" "}
                  {preview.is_unicode && (
                    <span
                      style={{
                        color: "var(--fabric-orange-600)",
                        fontSize: "0.85em",
                      }}
                    >
                      (UCS-2 / unicode)
                    </span>
                  )}
                </div>
              </div>
              <div className="psf-profile__field">
                <div className="psf-page__note" style={{ fontSize: "0.75em" }}>
                  VALID RECIPIENTS
                </div>
                <div
                  style={{ fontWeight: 600, color: "var(--fabric-green-700)" }}
                >
                  {preview.valid_count}
                </div>
              </div>
              <div className="psf-profile__field">
                <div className="psf-page__note" style={{ fontSize: "0.75em" }}>
                  INVALID ENTRIES
                </div>
                <div
                  style={{
                    fontWeight: 600,
                    color:
                      preview.invalid_phones.length > 0
                        ? "var(--fabric-red-600)"
                        : "var(--fabric-gray-500)",
                  }}
                >
                  {preview.invalid_phones.length}
                </div>
              </div>
              <div className="psf-profile__field">
                <div className="psf-page__note" style={{ fontSize: "0.75em" }}>
                  ESTIMATED CREDITS
                </div>
                <div style={{ fontWeight: 600 }}>
                  {preview.estimated_credits}
                </div>
              </div>
              <div className="psf-profile__field">
                <div className="psf-page__note" style={{ fontSize: "0.75em" }}>
                  ESTIMATED COST
                </div>
                <div
                  style={{
                    fontWeight: 700,
                    fontSize: "1.1em",
                    color: "var(--fabric-orange-700)",
                  }}
                >
                  {Number(preview.estimated_cost_rwf).toLocaleString()} RWF
                </div>
              </div>
            </div>

            <div style={{ marginTop: "var(--fabric-space-4)" }}>
              <div
                className="psf-page__note"
                style={{ fontSize: "0.75em", marginBottom: 8 }}
              >
                MESSAGE BODY
              </div>
              <div
                style={{
                  background: "var(--fabric-gray-50)",
                  padding: "var(--fabric-space-4)",
                  borderRadius: "var(--fabric-radius)",
                  whiteSpace: "pre-wrap",
                  fontFamily: "var(--fabric-font-sans)",
                  border: "1px solid var(--fabric-gray-200)",
                }}
              >
                {preview.message_body}
              </div>
            </div>

            {preview.invalid_phones.length > 0 && (
              <div style={{ marginTop: "var(--fabric-space-4)" }}>
                <div
                  className="psf-page__note"
                  style={{
                    fontSize: "0.75em",
                    marginBottom: 8,
                    color: "var(--fabric-red-600)",
                  }}
                >
                  INVALID PHONES (will be skipped) — showing first{" "}
                  {Math.min(preview.invalid_phones.length, 20)}
                </div>
                <div
                  style={{
                    fontFamily: "var(--fabric-font-mono)",
                    fontSize: "0.8rem",
                    color: "var(--fabric-red-600)",
                    whiteSpace: "pre-wrap",
                  }}
                >
                  {preview.invalid_phones.slice(0, 20).join(", ")}
                </div>
              </div>
            )}
          </section>

          <section className="psf-profile__section">
            <h2 className="psf-profile__section-title">Send</h2>
            <p
              className="psf-page__note"
              style={{ marginBottom: "var(--fabric-space-3)" }}
            >
              Save as a draft (no SMS sent — review later and dispatch from the
              detail page), or send now (immediate dispatch through InTouch).
            </p>
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: "var(--fabric-space-3)",
              }}
            >
              <button
                type="button"
                className="fabric-button fabric-button--ghost"
                onClick={() => setStep(2)}
              >
                ← Edit recipients
              </button>
              <button
                type="button"
                className="fabric-button fabric-button--ghost"
                disabled={creating}
                onClick={handleSaveDraft}
              >
                {creating && !sending ? "Saving…" : "Save as draft"}
              </button>
              <button
                type="button"
                className="psf-publish-panel__publish-btn"
                disabled={creating || preview.valid_count === 0}
                onClick={handleCreateAndSend}
              >
                {sending
                  ? "Sending…"
                  : creating
                    ? "Creating…"
                    : `✓ Send now (${preview.valid_count} SMS)`}
              </button>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
