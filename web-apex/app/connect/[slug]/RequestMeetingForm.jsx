"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import Icon from "@/components/common/Icon";
import { connectApi, getIdentity } from "@/lib/connect";

const PURPOSES = [
  ["explore", "Explore opportunities"],
  ["buy", "I want to buy from them"],
  ["supply", "I want to supply them"],
  ["invest", "Investment discussion"],
  ["partner", "Partnership"],
  ["distribute", "Distribution"],
];

function isoFrom(date, time) {
  if (!date || !time) return null;
  return new Date(`${date}T${time}`).toISOString();
}

export default function RequestMeetingForm({ targetSlug, targetName }) {
  const [identity, setIdentity] = useState({ profileId: null, name: null });
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    connect_purpose: "explore",
    subject: "",
    message: "",
    duration_minutes: 30,
    mode: "in_person",
    date: "",
    from: "09:00",
    to: "12:00",
  });
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    setIdentity(getIdentity());
  }, []);

  function set(k, v) {
    setForm((f) => ({ ...f, [k]: v }));
  }

  async function submit(e) {
    e.preventDefault();
    setError(null);

    const starts = isoFrom(form.date, form.from);
    const ends = isoFrom(form.date, form.to);
    if (!starts || !ends || new Date(ends) <= new Date(starts)) {
      setError("Choose a date and a time window that ends after it starts.");
      return;
    }

    setSending(true);
    try {
      const res = await connectApi.createRequest({
        requester_id: identity.profileId,
        target_slug: targetSlug,
        connect_purpose: form.connect_purpose,
        subject: form.subject.trim(),
        message: form.message.trim(),
        duration_minutes: Number(form.duration_minutes),
        mode: form.mode,
        proposed_windows: [{ starts_at: starts, ends_at: ends }],
      });
      setResult(res);
    } catch (e) {
      setError(e.message);
    } finally {
      setSending(false);
    }
  }

  if (result) {
    return (
      <div className="ct-panel ct-panel--ok">
        <h2 className="ct-panel__title">
          <Icon name="check" size={18} /> Request sent
        </h2>
        <p className="ct-note">{result.message}</p>
        <p className="ct-ref">
          Reference <strong>{result.reference_code}</strong>
        </p>
      </div>
    );
  }

  if (!identity.profileId) {
    return (
      <div className="ct-panel">
        <h2 className="ct-panel__title">Request a meeting</h2>
        <p className="ct-note">
          You need a business profile before you can request meetings. It takes
          a minute and lets others find you too.
        </p>
        <Link
          href="/connect/register"
          className="ct-btn ct-btn--primary ct-btn--full"
        >
          Create your profile
        </Link>
      </div>
    );
  }

  return (
    <div className="ct-panel">
      <h2 className="ct-panel__title">Request a meeting</h2>

      {!open ? (
        <>
          <p className="ct-note">
            Ask {targetName} to meet. They choose whether to accept — nothing is
            scheduled unless they agree.
          </p>
          <button
            type="button"
            className="ct-btn ct-btn--primary ct-btn--full"
            onClick={() => setOpen(true)}
          >
            <Icon name="calendar" size={16} /> Request a meeting
          </button>
        </>
      ) : (
        <form onSubmit={submit} className="ct-form">
          <label className="ct-field">
            <span>Purpose</span>
            <select
              value={form.connect_purpose}
              onChange={(e) => set("connect_purpose", e.target.value)}
            >
              {PURPOSES.map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          </label>

          <label className="ct-field">
            <span>Subject *</span>
            <input
              value={form.subject}
              onChange={(e) => set("subject", e.target.value)}
              placeholder="e.g. Distributing your products in Rwanda"
              maxLength={200}
              required
            />
          </label>

          <label className="ct-field">
            <span>Message *</span>
            <textarea
              rows={4}
              value={form.message}
              onChange={(e) => set("message", e.target.value)}
              placeholder="Briefly explain who you are and what you'd like to discuss."
              maxLength={3000}
              required
            />
          </label>

          <label className="ct-field">
            <span>Preferred date *</span>
            <input
              type="date"
              value={form.date}
              onChange={(e) => set("date", e.target.value)}
              required
            />
          </label>

          <div className="ct-field-row">
            <label className="ct-field">
              <span>Available from *</span>
              <input
                type="time"
                value={form.from}
                onChange={(e) => set("from", e.target.value)}
                required
              />
            </label>
            <label className="ct-field">
              <span>Until *</span>
              <input
                type="time"
                value={form.to}
                onChange={(e) => set("to", e.target.value)}
                required
              />
            </label>
          </div>

          <div className="ct-field-row">
            <label className="ct-field">
              <span>Length</span>
              <select
                value={form.duration_minutes}
                onChange={(e) => set("duration_minutes", e.target.value)}
              >
                <option value={30}>30 minutes</option>
                <option value={45}>45 minutes</option>
                <option value={60}>1 hour</option>
                <option value={90}>1.5 hours</option>
              </select>
            </label>
            <label className="ct-field">
              <span>Format</span>
              <select
                value={form.mode}
                onChange={(e) => set("mode", e.target.value)}
              >
                <option value="in_person">In person</option>
                <option value="virtual">Online</option>
              </select>
            </label>
          </div>

          <p className="ct-note ct-note--small">
            PSF picks the exact time inside your window and confirms the venue.
          </p>

          {error && <div className="ct-error">{error}</div>}

          <div className="ct-form__actions">
            <button
              type="button"
              className="ct-btn ct-btn--ghost"
              onClick={() => setOpen(false)}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="ct-btn ct-btn--primary"
              disabled={sending}
            >
              {sending ? "Sending…" : "Send request"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
