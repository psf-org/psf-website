export function formatDate(iso, lang = "en") {
  if (!iso) return "";
  const d = new Date(iso);
  return new Intl.DateTimeFormat(
    lang === "en" ? "en-US" : lang === "fr" ? "fr-FR" : "rw-RW",
    {
      year: "numeric",
      month: "short",
      day: "numeric",
    },
  ).format(d);
}

export function timeAgo(iso, lang = "en") {
  if (!iso) return "";
  const seconds = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  const intervals = [
    { label: { en: "year", fr: "an", rw: "umwaka" }, sec: 31536000 },
    { label: { en: "month", fr: "mois", rw: "ukwezi" }, sec: 2592000 },
    { label: { en: "day", fr: "jour", rw: "iminsi" }, sec: 86400 },
    { label: { en: "hour", fr: "heure", rw: "isaha" }, sec: 3600 },
    { label: { en: "minute", fr: "minute", rw: "iminota" }, sec: 60 },
  ];
  for (const i of intervals) {
    const count = Math.floor(seconds / i.sec);
    if (count >= 1) {
      const word = i.label[lang] || i.label.en;
      const ago = lang === "fr" ? "il y a" : "ago";
      return lang === "fr"
        ? `${ago} ${count} ${word}${count > 1 ? "s" : ""}`
        : `${count} ${word}${count > 1 ? "s" : ""} ${ago}`;
    }
  }
  return lang === "fr" ? "à l'instant" : "just now";
}

export function compactNumber(n, lang = "en") {
  return new Intl.NumberFormat(
    lang === "en" ? "en-US" : lang === "fr" ? "fr-FR" : "rw-RW",
    {
      notation: "compact",
      maximumFractionDigits: 1,
    },
  ).format(n);
}
