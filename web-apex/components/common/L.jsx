"use client";

import { useI18n } from "@/lib/i18n-context";

/** GUIDE-029: one text in the visitor's language. <L en={post.title_en} fr={post.title_fr} />
 *  French (or Kinyarwanda) when chosen in the header AND written for this item; English otherwise. No extra request. */
export default function L({ en, fr, rw }) {
  const { lang } = useI18n();
  const v = (lang === "fr" && fr) || (lang === "rw" && rw) || en;
  return v ?? null;
}

/** For long rendered blocks (article bodies…): both are in the page, CSS shows the one for <html lang>. */
export function LBlock({ en, fr }) {
  if (!fr) return en;
  return (
    <div className="i18n-pair">
      <div data-l="en">{en}</div>
      <div data-l="fr" lang="fr">{fr}</div>
    </div>
  );
}
