import en from "@/locales/en";
import fr from "@/locales/fr";
import rw from "@/locales/rw";

export const DEFAULT_LANGUAGE = "en";
// Kinyarwanda is hidden for now (GUIDE-022). The translations stay in locales/rw.js:
// set NEXT_PUBLIC_LANG_RW=true in web-apex/.env.local and rebuild to show it again.
export const SUPPORTED_LANGUAGES = process.env.NEXT_PUBLIC_LANG_RW === "true" ? ["en", "fr", "rw"] : ["en", "fr"];
export const LANGUAGE_LABELS = { en: "English", fr: "Français", rw: "Kinyarwanda" };
export const TRANSLATIONS = { en, fr, rw };
