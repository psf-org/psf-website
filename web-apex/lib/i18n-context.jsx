"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
} from "react";
import {
  SUPPORTED_LANGUAGES,
  DEFAULT_LANGUAGE,
  TRANSLATIONS,
} from "@/config/i18n";

const I18nContext = createContext({
  lang: DEFAULT_LANGUAGE,
  setLang: () => {},
  t: (key, fallback) => fallback || key,
});

function readCookie(name) {
  if (typeof document === "undefined") return null;
  const m = document.cookie.match(new RegExp("(^| )" + name + "=([^;]+)"));
  return m ? decodeURIComponent(m[2]) : null;
}

function writeCookie(name, value) {
  if (typeof document === "undefined") return;
  const oneYear = 60 * 60 * 24 * 365;
  document.cookie = `${name}=${encodeURIComponent(value)}; max-age=${oneYear}; path=/; SameSite=Lax`;
}

function fill(text, vars) {
  if (!vars) return text;
  return text.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));
}

export function I18nProvider({ children }) {
  const [lang, setLangState] = useState(DEFAULT_LANGUAGE);

  useEffect(() => {
    const fromCookie = readCookie("psf_lang");
    if (fromCookie && SUPPORTED_LANGUAGES.includes(fromCookie)) {
      setLangState(fromCookie);
      document.documentElement.lang = fromCookie;   // GUIDE-029: LBlock (CSS) follows <html lang>
    }
  }, []);

  const setLang = useCallback((next) => {
    if (!SUPPORTED_LANGUAGES.includes(next)) return;
    setLangState(next);
    writeCookie("psf_lang", next);
    document.documentElement.lang = next;
  }, []);

  /**
   * Dot-path translator with EN fallback chain.
   * t("nav.home")  →  "Home" (or "Accueil" if lang=fr)
   * t("foo.bar", "Fallback") — explicit fallback
   */
  const t = useCallback(
    (key, fallback, vars) => {
      const parts = key.split(".");
      const tryLangs = [lang, "en"];
      for (const l of tryLangs) {
        let cursor = TRANSLATIONS[l];
        let found = true;
        for (const p of parts) {
          if (cursor && typeof cursor === "object" && p in cursor) {
            cursor = cursor[p];
          } else {
            found = false;
            break;
          }
        }
        if (found && typeof cursor === "string") return fill(cursor, vars);
      }
      return fill(fallback ?? key, vars);
    },
    [lang],
  );

  return (
    <I18nContext.Provider value={{ lang, setLang, t }}>
      {children}
    </I18nContext.Provider>
  );
}

export function useI18n() {
  return useContext(I18nContext);
}
