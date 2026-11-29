"use client";

import Link from "next/link";
import Image from "next/image";
import { useEffect, useState } from "react";
import { useI18n } from "@/lib/i18n-context";
import { visibleNav } from "@/config/navigation";

const TOP_NAV = visibleNav();
import { SITE } from "@/config/site";
import Icon from "@/components/common/Icon";
import MegaMenu from "./MegaMenu";
import MobileNavDrawer from "./MobileNavDrawer";
import LangSwitcher from "@/components/common/LangSwitcher";
import "./Header.css";

export default function Header() {
  const { t } = useI18n();
  const [scrolled, setScrolled] = useState(false);
  const [openKey, setOpenKey] = useState(null); // mega menu open key
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <>
      <header className="hdr" data-scrolled={scrolled}>
        <div className="hdr__inner">
          {/* Logo */}
          <Link href="/" className="hdr__brand" aria-label="PSF Home">
            <Image
              src="/logo/logo-icon.png"
              alt="PSF"
              width={64}
              height={64}
              priority
            />
          </Link>

          {/* Desktop nav */}
          <nav className="hdr__nav" aria-label="Primary">
            <ul className="hdr__nav-list">
              {TOP_NAV.map((item) => (
                <li
                  key={item.key}
                  className="hdr__nav-item"
                  onMouseEnter={() => item.columns && setOpenKey(item.key)}
                  onMouseLeave={() => item.columns && setOpenKey(null)}
                >
                  {item.columns ? (
                    <button
                      type="button"
                      className="hdr__nav-link hdr__nav-link--has-menu"
                      aria-expanded={openKey === item.key}
                      aria-haspopup="true"
                      onClick={() =>
                        setOpenKey(openKey === item.key ? null : item.key)
                      }
                    >
                      {t(item.labelKey)}
                      <Icon name="chevronDown" size={16} />
                    </button>
                  ) : (
                    <Link href={item.href} className="hdr__nav-link">
                      {t(item.labelKey)}
                    </Link>
                  )}

                  {item.columns && openKey === item.key && (
                    <MegaMenu item={item} onClose={() => setOpenKey(null)} />
                  )}
                </li>
              ))}
            </ul>
          </nav>

          {/* Right cluster: language + Members CTA */}
          <div className="hdr__actions">
            <LangSwitcher />
            <a
              href={SITE.apply.href}
              target={SITE.apply.external ? "_blank" : undefined}
              rel={SITE.apply.external ? "noopener noreferrer" : undefined}
              className="hdr__cta"
            >
              {t("nav.members")}
              {SITE.apply.external && <Icon name="arrowUpRight" size={14} />}
            </a>
            <button
              className="hdr__hamburger"
              type="button"
              aria-label="Open menu"
              aria-expanded={mobileOpen}
              onClick={() => setMobileOpen(true)}
            >
              <Icon name="menu" size={24} />
            </button>
          </div>
        </div>
      </header>

      <MobileNavDrawer open={mobileOpen} onClose={() => setMobileOpen(false)} />
    </>
  );
}
