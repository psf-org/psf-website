"use client";

import { useState, useEffect } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import Section from "@/components/common/Section";
import Container from "@/components/common/Container";
import Icon from "@/components/common/Icon";
import { connectApi } from "@/lib/connect";
import "../../Connect.css";

const PURPOSE_LABEL = {
  explore: "Explore opportunities",
  buy: "Wants to buy from you",
  supply: "Wants to supply you",
  invest: "Investment discussion",
  partner: "Partnership",
  distribute: "Distribution",
  other: "Other",
};

function fmtWindow(w) {
  const s = new Date(w.starts_at);
  const e = new Date(w.ends_at);
  return `${s.toLocaleDateString(undefined, {
    weekday: "short",
    day: "numeric",
    month: "short",
  })}, ${s.toLocaleTimeString(undefined, {
    hour: "2-digit",
    minute: "2-digit",
  })} – ${e.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })}`;
}

export default function RespondPage() {
  const { token } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [declining, setDeclining] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(null);

  useEffect(() => {
    connectApi
      .viewRequest(token)
      .then(setData)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [token]);

  async function act(action) {
    setBusy(true);
    setError(null);
    try {
      const res = await connectApi.respond(token, {
        action,
        decline_reason: action === "decline" ? reason.trim() || null : null,
      });
      setDone(res);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <Section padding="default">
        <Container>
          <p className="ct-note">Loading request…</p>
        </Container>
      </Section>
    );
  }

  if (error && !data) {
    return (
      <Section padding="default">
        <Container>
          <div className="ct-done">
            <Icon name="close" size={36} color="#b91c1c" />
            <h1>Link not valid</h1>
            <p>{error}</p>
            <Link href="/connect" className="ct-btn ct-btn--outline">
              Go to Business Connect
            </Link>
          </div>
        </Container>
      </Section>
    );
  }

  if (done) {
    const accepted = done.status === "accepted";
    return (
      <Section padding="default">
        <Container>
          <div className="ct-done">
            <Icon
              name={accepted ? "check" : "close"}
              size={40}
              color={accepted ? "#059669" : "#64748b"}
            />
            <h1>{accepted ? "Meeting accepted" : "Request declined"}</h1>
            <p>{done.message}</p>
            {accepted && (
              <p className="ct-ref">
                Reference <strong>{done.reference_code}</strong>
              </p>
            )}
            <Link href="/connect/browse" className="ct-btn ct-btn--outline">
              Browse businesses
            </Link>
          </div>
        </Container>
      </Section>
    );
  }

  const { request: req, requester, meeting } = data;
  const alreadyAnswered = req.status !== "pending";

  return (
    <Section padding="default">
      <Container>
        <div className="ct-respond">
          <header className="ct-respond__head">
            <span className="ct-eyebrow">Meeting request</span>
            <h1>{requester.display_name} would like to meet you</h1>
            <p className="ct-respond__sub">
              {requester.city ? `${requester.city}, ` : ""}
              {requester.country}
              {requester.tagline ? ` · ${requester.tagline}` : ""}
            </p>
          </header>

          <div className="ct-respond__grid">
            <div className="ct-panel">
              <h2 className="ct-panel__title">Their request</h2>
              <dl className="ct-dl">
                <dt>Purpose</dt>
                <dd>
                  {PURPOSE_LABEL[req.connect_purpose] || req.connect_purpose}
                </dd>
                <dt>Subject</dt>
                <dd>{req.subject}</dd>
                <dt>Message</dt>
                <dd className="ct-dl__long">{req.message}</dd>
                <dt>Length</dt>
                <dd>
                  {req.duration_minutes} minutes ·{" "}
                  {req.mode === "virtual" ? "Online" : "In person"}
                </dd>
                <dt>They're available</dt>
                <dd>
                  {(req.proposed_windows || []).map((w, i) => (
                    <div key={i}>{fmtWindow(w)}</div>
                  ))}
                </dd>
              </dl>
            </div>

            <div className="ct-panel">
              <h2 className="ct-panel__title">About them</h2>
              {requester.about_en && (
                <p className="ct-block__body">{requester.about_en}</p>
              )}
              {requester.offers_en && (
                <p className="ct-block__body">
                  <strong>Offers:</strong> {requester.offers_en}
                </p>
              )}
              {requester.seeks_en && (
                <p className="ct-block__body">
                  <strong>Looking for:</strong> {requester.seeks_en}
                </p>
              )}
              {requester.slug && (
                <Link href={`/connect/${requester.slug}`} className="ct-link">
                  <Icon name="arrowRight" size={15} /> See full profile
                </Link>
              )}
            </div>
          </div>

          {alreadyAnswered ? (
            <div className="ct-panel ct-panel--muted">
              <p className="ct-note">
                This request was already <strong>{req.status}</strong>.
                {meeting && ` Meeting reference ${meeting.reference_code}.`}
              </p>
            </div>
          ) : (
            <div className="ct-decide">
              <p className="ct-note">
                You're in control — accept only if you want this meeting. If you
                accept, PSF confirms a time inside their window and texts you
                the venue.
              </p>

              {error && <div className="ct-error">{error}</div>}

              {!declining ? (
                <div className="ct-decide__actions">
                  <button
                    type="button"
                    className="ct-btn ct-btn--primary"
                    disabled={busy}
                    onClick={() => act("accept")}
                  >
                    <Icon name="check" size={16} /> Yes, I'd like to meet
                  </button>
                  <button
                    type="button"
                    className="ct-btn ct-btn--ghost"
                    disabled={busy}
                    onClick={() => setDeclining(true)}
                  >
                    No, thank you
                  </button>
                </div>
              ) : (
                <div className="ct-form">
                  <label className="ct-field">
                    <span>Reason (optional — only PSF sees this)</span>
                    <textarea
                      rows={3}
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                      placeholder="e.g. Not the right fit at the moment"
                    />
                  </label>
                  <div className="ct-decide__actions">
                    <button
                      type="button"
                      className="ct-btn ct-btn--ghost"
                      onClick={() => setDeclining(false)}
                    >
                      Back
                    </button>
                    <button
                      type="button"
                      className="ct-btn ct-btn--danger"
                      disabled={busy}
                      onClick={() => act("decline")}
                    >
                      Confirm decline
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </Container>
    </Section>
  );
}
