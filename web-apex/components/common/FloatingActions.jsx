"use client";

import { useState } from "react";
import { useI18n } from "@/lib/i18n-context";
import Icon from "./Icon";
import FeedbackModal from "./FeedbackModal";
import AskAiModal from "./AskAiModal";
import "./FloatingActions.css";

export default function FloatingActions() {
  const { t } = useI18n();
  const [openFeedback, setOpenFeedback] = useState(false);
  const [openAi, setOpenAi] = useState(false);

  return (
    <>
      <div className="fab-cluster">
        <button
          type="button"
          className="fab fab--ai"
          aria-label={t("common.askAI")}
          onClick={() => setOpenAi(true)}
        >
          <Icon name="ai" size={20} color="#fff" />
          <span className="fab__label">{t("common.askAI")}</span>
        </button>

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

      <AskAiModal open={openAi} onClose={() => setOpenAi(false)} />
      <FeedbackModal
        open={openFeedback}
        onClose={() => setOpenFeedback(false)}
      />
    </>
  );
}
