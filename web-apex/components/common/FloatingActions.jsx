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

  return (
    <>
      <div className="fab-cluster">
        {SITE.features.aiChat && (
          <button
            type="button"
            className="fab fab--ai"
            aria-label={t("common.askAI")}
            onClick={() =>
              alert("AI chat coming after Expo — PSF SLM is being trained.")
            }
          >
            <Icon name="ai" size={20} color="white" />
            <span className="fab__label">{t("common.askAI")}</span>
          </button>
        )}

        {!SITE.features.aiChat && (
          <div
            className="fab fab--ai fab--soon"
            onMouseEnter={() => setAiTooltip(true)}
            onMouseLeave={() => setAiTooltip(false)}
            role="button"
            aria-label={t("common.askAI") + " (coming soon)"}
          >
            <Icon name="ai" size={20} color="white" />
            <span className="fab__label">{t("common.askAI")}</span>
            {aiTooltip && <div className="fab__tooltip">Coming after Expo</div>}
          </div>
        )}

        <button
          type="button"
          className="fab fab--feedback"
          aria-label={t("feedback.buttonLabel")}
          onClick={() => setOpenFeedback(true)}
        >
          <Icon name="feedback" size={20} color="white" />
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
