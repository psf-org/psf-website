// Codenames are English; display labels can be the local idiom (Kwibuka).
export const TYPE_LABELS = {
  commemoration: {
    display: "Kwibuka",
    icon: "🕯️",
    description: "Annual commemoration period with countdown",
  },
  membership: {
    display: "Membership",
    icon: "🪪",
    description: "Membership renewal / fee notices",
  },
  expo: {
    display: "Expo / Exhibition",
    icon: "🏛️",
    description: "RITF, regional expos",
  },
  custom: {
    display: "Custom (super-admin)",
    icon: "✨",
    description: "Free-form announcement",
  },
};

export const TYPE_DEFAULTS = {
  commemoration: {
    background_color: "#0c0c0c",
    text_color: "#ffffff",
    accent_color: "#f97316",
    subtitle_en: "REMEMBER · UNITE · RENEW",
    countdown_label_en: "DAYS LEFT",
  },
  membership: {
    background_color: "#10b981",
    text_color: "#ffffff",
    accent_color: "#ffffff",
  },
  expo: {
    background_color: "#f97316",
    text_color: "#ffffff",
    accent_color: "#ffffff",
  },
  custom: {
    background_color: "#1a1a1a",
    text_color: "#ffffff",
    accent_color: "#f97316",
  },
};

export const LAYOUT_LABELS = {
  compact_3zone: "Compact 3-zone (logo + countdown + tagline)",
  marquee_headline: "Marquee headline (single line + CTA)",
};

export const STATUS_VARIANT = {
  draft: "inactive",
  published: "active",
  hidden: "suspended",
  archived: "inactive",
};
