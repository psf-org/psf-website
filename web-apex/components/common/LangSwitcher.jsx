"use client";

import { useRef, useState, useEffect } from "react";
import { useI18n } from "@/lib/i18n-context";
import { SUPPORTED_LANGUAGES, LANGUAGE_LABELS } from "@/config/i18n";
import Icon from "./Icon";
import "./LangSwitcher.css";

export default function LangSwitcher({ inline = false }) {
  const { lang, setLang } = useI18n();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    function onClick(e) {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    }
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  return (
    <div ref={ref} className={`lang ${inline ? "lang--inline" : ""}`}>
      <button
        type="button"
        className="lang__btn"
        aria-haspopup="true"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <Icon name="globe" size={16} />
        <span>{lang.toUpperCase()}</span>
        <Icon name="chevronDown" size={14} />
      </button>
      {open && (
        <div className="lang__menu" role="menu">
          {SUPPORTED_LANGUAGES.map((code) => (
            <button
              key={code}
              type="button"
              className={`lang__item ${lang === code ? "lang__item--active" : ""}`}
              onClick={() => {
                setLang(code);
                setOpen(false);
              }}
            >
              <span className="lang__code">{code.toUpperCase()}</span>
              <span className="lang__name">{LANGUAGE_LABELS[code]}</span>
              {lang === code && <Icon name="check" size={14} color="#10b981" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
