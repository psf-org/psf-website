"use client";

import { useState } from "react";
import { useI18n } from "@/lib/i18n-context";
import { SITE } from "@/config/site";
import Icon from "./Icon";
import FeedbackModal from "./FeedbackModal";
import "./FloatingActions.css";

export default function FloatingActions() {
  const { t } = useI18n();
  const [openFeedback, setOpenFeedback] = useState(false);
  const [aiTooltip, setAiTooltip] = useState(false);
  const aiEnabled = SITE.features?.aiChat === true;

  return (
    <>
      <div className="fab-cluster">
        <div
          className={`fab fab--ai ${aiEnabled ? "" : "fab--soon"}`}
          role="button"
          tabIndex={0}
          aria-label={t("common.askAI") + (aiEnabled ? "" : " (coming soon)")}
          onMouseEnter={() => !aiEnabled && setAiTooltip(true)}
          onMouseLeave={() => !aiEnabled && setAiTooltip(false)}
          onClick={() =>
            aiEnabled &&
            alert("AI chat coming after Expo — PSF SLM is being trained.")
          }
        >
          <Icon name="ai" size={20} color="#fff" />
          <span className="fab__label">{t("common.askAI")}</span>
          {!aiEnabled && aiTooltip && (
            <div className="fab__tooltip">Coming after Expo</div>
          )}
        </div>

        <button
          type="button"
          className="fab fab--feedback"
          aria-label={t("feedback.buttonLabel")}
          onClick={() => setOpenFeedback(true)}
        >
          <Icon name="feedback" size={20} color="#fff" />
          <span className="fab__label">{t("feedback.buttonLabel")}</span>
        </button>
      </div>

      <FeedbackModal
        open={openFeedback}
        onClose={() => setOpenFeedback(false)}
      />
    </>
  );
}
