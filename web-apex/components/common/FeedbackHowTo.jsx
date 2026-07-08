"use client";

import { useState } from "react";
import Icon from "./Icon";
import "./FeedbackHowTo.css";

export default function FeedbackHowTo({ compact = false }) {
  const [open, setOpen] = useState(true);
  if (!open) return null;

  return (
    <div className={`fb-howto ${compact ? "fb-howto--compact" : ""}`}>
      <button
        type="button"
        className="fb-howto__close"
        onClick={() => setOpen(false)}
        aria-label="Dismiss tip"
      >
        <Icon name="close" size={16} />
      </button>
      <div className="fb-howto__title">
        <Icon name="info" size={16} /> How to get the best response
      </div>
      <ul className="fb-howto__list">
        <li>
          Pick the category that fits — it routes your message to the right
          team.
        </li>
        <li>Be specific: what happened, where, and what you'd like to see.</li>
        <li>
          Want a reply? Include your email — otherwise it stays anonymous to us.
        </li>
      </ul>
    </div>
  );
}
