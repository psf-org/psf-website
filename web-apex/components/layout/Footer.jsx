"use client";

import Link from "next/link";
import { useI18n } from "@/lib/i18n-context";
import { SITE } from "@/config/site";
import { FOOTER, visibleItems } from "@/config/navigation";
import Icon from "@/components/common/Icon";
import NewsletterSubscribe from "@/components/common/NewsletterSubscribe";
import "./Footer.css";

export default function Footer() {
  const { t } = useI18n();
  const year = new Date().getFullYear();

  const socials = [
    ["twitter", SITE.social.twitter, "Twitter"],
    ["facebook", SITE.social.facebook, "Facebook"],
    ["linkedin", SITE.social.linkedin, "LinkedIn"],
    ["youtube", SITE.social.youtube, "YouTube"],
    ["instagram", SITE.social.instagram, "Instagram"],
  ].filter(([, href]) => href);

  return (
    <footer className="ftr">
      <div className="ftr__top">
        <div className="ftr__top-inner">
          {/* About + socials (no logo) */}
          <div className="ftr__col ftr__col--about">
            <h3 className="ftr__col-title">{t("footer.whoWeAre")}</h3>
            <p className="ftr__about-blurb">{FOOTER.about.blurb}</p>
            <div className="ftr__social">
              {socials.map(([name, href, label]) => (
                <a
                  key={name}
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={label}
                  className="ftr__social-link"
                >
                  <Icon name={name} size={17} color="#fff" />
                </a>
              ))}
            </div>
          </div>

          {/* Quick Links */}
          <div className="ftr__col ftr__col--links">
            <h3 className="ftr__col-title">{FOOTER.quickLinks.title}</h3>
            <ul className="ftr__list">
              {FOOTER.quickLinks.items.map((it) => (
                <li key={it.href}>
                  <Link href={it.href}>{it.label}</Link>
                </li>
              ))}
            </ul>
          </div>

          {/* PSF Links */}
          <div className="ftr__col ftr__col--links">
            <h3 className="ftr__col-title">{FOOTER.psfLinks.title}</h3>
            <ul className="ftr__list">
              {visibleItems(FOOTER.psfLinks.items).map((it) => (
                <li key={it.href}>
                  {it.external ? (
                    <a href={it.href} target="_blank" rel="noopener noreferrer">
                      {it.label} <Icon name="arrowUpRight" size={12} />
                    </a>
                  ) : (
                    <Link href={it.href}>{it.label}</Link>
                  )}
                </li>
              ))}
            </ul>
          </div>

          {/* Contact — real values */}
          <div className="ftr__col ftr__col--contact">
            <h3 className="ftr__col-title">{t("footer.contact")}</h3>
            <ul className="ftr__list ftr__list--icons">
              <li>
                <Icon name="mapPin" size={16} color="#fff" />
                <span>
                  {SITE.contact.address}
                  <br />
                  <small>{SITE.contact.poBox}</small>
                </span>
              </li>
              <li>
                <Icon name="mail" size={16} color="#fff" />
                <a href={`mailto:${SITE.contact.email}`}>
                  {SITE.contact.email}
                </a>
              </li>
              <li>
                <Icon name="phone" size={16} color="#fff" />
                <a href={`tel:${SITE.contact.phone.replace(/[^0-9+]/g, "")}`}>
                  {SITE.contact.phone}
                </a>
              </li>
              <li>
                <Icon name="phone" size={16} color="#fff" />
                <span>Toll Free: {SITE.contact.tollFree}</span>
              </li>
            </ul>
          </div>
        </div>
      </div>

      {/* Newsletter band */}
      <div className="ftr__newsletter-band">
        <div className="ftr__newsletter-inner">
          <div className="ftr__newsletter-text">
            <h3>{t("newsletter.title")}</h3>
            <p>{t("newsletter.lead")}</p>
          </div>
          <NewsletterSubscribe variant="footer" />
        </div>
      </div>

      {/* Bottom strip */}
      <div className="ftr__bottom">
        <div className="ftr__bottom-inner">
          <div>{t("footer.copyright", undefined, { year })}. {t("copyright.short")}</div>
          <div className="ftr__bottom-links">
            <Link href="/privacy">{t("footer.privacy")}</Link>
            <Link href="/terms">{t("footer.terms")}</Link>
            <Link href="/copyright">Copyright</Link>
            <Link href="/sitemap.xml">Sitemap</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
