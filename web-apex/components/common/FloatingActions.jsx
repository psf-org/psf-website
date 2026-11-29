"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useI18n } from "@/lib/i18n-context";
import Icon from "./Icon";
import AskAiModal from "./AskAiModal";
import { SITE } from "@/config/site";
import "./FloatingActions.css";

// The "Ask PSF" button shows only when SITE.features.aiChat is on (NEXT_PUBLIC_AI_CHAT_ENABLED=true).
// Questions already asked stay in Admin → Assistant questions either way.
export default function FloatingActions() {
  const { t } = useI18n();
  const path = usePathname();
  const [openAi, setOpenAi] = useState(false);
  if (path?.startsWith("/staff/") || path?.startsWith("/verify/")) return null;
  const ai = SITE.features.aiChat;
  const feedback = SITE.features.feedbackButton && path !== "/feedback";
  if (!ai && !feedback) return null;
  return (
    <>
      <div className="fab-cluster">
        {ai && (
          <button type="button" className="fab fab--ai" aria-label={t("common.askAI")} onClick={() => setOpenAi(true)}>
            <Icon name="ai" size={20} color="#fff" />
            <span className="fab__label">{t("common.askAI")}</span>
          </button>
        )}
        {feedback && (
          <Link href="/feedback" className="fab fab--feedback" aria-label={t("feedback.buttonLabel")}>
            <Icon name="feedback" size={20} color="#fff" />
            <span className="fab__label">{t("feedback.buttonLabel")}</span>
          </Link>
        )}
      </div>
      {ai && <AskAiModal open={openAi} onClose={() => setOpenAi(false)} />}
    </>
  );
}
