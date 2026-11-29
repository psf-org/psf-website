"use client";

import Link from "next/link";
import { useState, useEffect } from "react";
import { useI18n } from "@/lib/i18n-context";
import { visibleNav } from "@/config/navigation";

const TOP_NAV = visibleNav();
import { SITE } from "@/config/site";
import Icon from "@/components/common/Icon";
import LangSwitcher from "@/components/common/LangSwitcher";
import "./MobileNavDrawer.css";

export default function MobileNavDrawer({ open, onClose }) {
  const { t } = useI18n();
  const [expanded, setExpanded] = useState(null);

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <>
      <div className="mnd-scrim" data-open={open} onClick={onClose} />
      <aside className="mnd" data-open={open} aria-hidden={!open}>
        <div className="mnd__head">
          <span className="mnd__brand">PSF</span>
          <button
            type="button"
            className="mnd__close"
            onClick={onClose}
            aria-label="Close menu"
          >
            <Icon name="close" size={24} />
          </button>
        </div>

        <nav className="mnd__nav">
          <ul>
            {TOP_NAV.map((item) => (
              <li key={item.key} className="mnd__item">
                {item.columns ? (
                  <>
                    <button
                      type="button"
                      className="mnd__link mnd__link--has-menu"
                      aria-expanded={expanded === item.key}
                      onClick={() =>
                        setExpanded(expanded === item.key ? null : item.key)
                      }
                    >
                      {t(item.labelKey)}
                      <Icon name="chevronDown" size={18} />
                    </button>
                    {expanded === item.key && (
                      <ul className="mnd__sub">
                        {item.columns
                          .flatMap((c) => c.items)
                          .map((it, i) => (
                            <li key={i}>
                              {it.external ? (
                                <a
                                  href={it.href}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="mnd__sublink"
                                  onClick={onClose}
                                >
                                  {it.label}
                                  <Icon name="arrowUpRight" size={14} />
                                </a>
                              ) : it.comingSoon ? (
                                <span className="mnd__sublink mnd__sublink--disabled">
                                  {it.label}
                                  <span className="mnd__badge">
                                    Coming soon
                                  </span>
                                </span>
                              ) : (
                                <Link
                                  href={it.href}
                                  className="mnd__sublink"
                                  onClick={onClose}
                                >
                                  {it.label}
                                </Link>
                              )}
                            </li>
                          ))}
                      </ul>
                    )}
                  </>
                ) : (
                  <Link
                    href={item.href}
                    className="mnd__link"
                    onClick={onClose}
                  >
                    {t(item.labelKey)}
                  </Link>
                )}
              </li>
            ))}
          </ul>
        </nav>

        <div className="mnd__foot">
          <a
            href={SITE.apply.href}
            className="mnd__cta"
            target={SITE.apply.external ? "_blank" : undefined}
            rel={SITE.apply.external ? "noopener noreferrer" : undefined}
          >
            {t("nav.members")}
            {SITE.apply.external && <Icon name="arrowUpRight" size={14} />}
          </a>
          <LangSwitcher inline />
        </div>
      </aside>
    </>
  );
}
