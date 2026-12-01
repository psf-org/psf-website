"use client";
// Profile details shown only when the visitor asks (GUIDE-021): the office e-mail is not in the page
// until "Show e-mail" is pressed (it is sent encoded, so address harvesters do not read it), and the
// Journey lists roles first, with the years behind "Show dates". Nothing is deleted: one click shows it.
import { useState } from "react";
import Icon from "@/components/common/Icon";

export function RevealEmail({ encoded }) {
  const [email, setEmail] = useState(null);
  if (!encoded) return null;
  if (email) {
    return (
      <a href={`mailto:${email}`} className="prof__social">
        <Icon name="mail" size={18} /> {email}
      </a>
    );
  }
  return (
    <button
      type="button"
      className="prof__social prof__social--reveal"
      onClick={() => {
        try { setEmail(atob(encoded).split("").reverse().join("")); } catch { setEmail(""); }
      }}
    >
      <Icon name="mail" size={18} /> Show e-mail
    </button>
  );
}

function fmtRange(a, b, current) {
  const y = (s) => (s ? new Date(s).getFullYear() : null);
  const from = y(a);
  const to = y(b);
  if (!from) return "";
  return to && !current ? `${from} – ${to}` : `${from} – Present`;
}

export function Journey({ items = [] }) {
  const [dates, setDates] = useState(false);
  if (!items.length) return null;
  const hasDates = items.some((t) => t.started_at);
  return (
    <div className="prof__timeline">
      <div className="prof__tl-top">
        <h2 className="prof__h2">Journey</h2>
        {hasDates && (
          <button type="button" className="prof__tl-toggle" onClick={() => setDates((v) => !v)} aria-pressed={dates}>
            {dates ? "Hide dates" : "Show dates"}
          </button>
        )}
      </div>
      <ul className="prof__tl">
        {items.map((t, i) => (
          <li key={i} className={`prof__tl-item${t.is_current ? " prof__tl-item--current" : ""}`}>
            <span className="prof__tl-dot" />
            <div className="prof__tl-content">
              <div className="prof__tl-head">
                <span className="prof__tl-role">{t.position || "—"}</span>
                {t.is_current && <span className="prof__tl-badge prof__tl-badge--now">Current</span>}
                {t.reason_label && <span className="prof__tl-badge">{t.reason_label}</span>}
              </div>
              {t.department && <div className="prof__tl-dept">{t.department}</div>}
              {dates && t.started_at && <div className="prof__tl-range">{fmtRange(t.started_at, t.ended_at, t.is_current)}</div>}
              {t.notes && !/user_id/i.test(t.notes) && <div className="prof__tl-notes">{t.notes}</div>}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
