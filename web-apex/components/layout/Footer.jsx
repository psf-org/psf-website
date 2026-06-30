"use client";

import Link from "next/link";
import Image from "next/image";
import { useI18n } from "@/lib/i18n-context";
import { SITE } from "@/config/site";
import { FOOTER } from "@/config/navigation";
import Icon from "@/components/common/Icon";
import NewsletterSubscribe from "@/components/common/NewsletterSubscribe";
import "./Footer.css";

export default function Footer() {
  const { t } = useI18n();
  const year = new Date().getFullYear();

  return (
    <footer className="ftr">
      <div className="ftr__top">
        <div className="ftr__top-inner">
          {/* About + logo + socials */}
          <div className="ftr__col ftr__col--about">
            <Link href="/" className="ftr__brand" aria-label="PSF Home">
              <Image
                src="/logo/banner-logo-psf.png"
                alt="PSF"
                width={120}
                height={160}
                className="ftr__logo"
              />
            </Link>
            <h3 className="ftr__col-title">{t("footer.whoWeAre")}</h3>
            <p className="ftr__about-blurb">{FOOTER.about.blurb}</p>
            <div className="ftr__social">
              <a
                href={SITE.social.twitter}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Twitter"
                className="ftr__social-link"
              >
                <Icon name="twitter" size={18} color="#fff" />
              </a>
              <a
                href={SITE.social.facebook}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Facebook"
                className="ftr__social-link"
              >
                <Icon name="facebook" size={18} color="#fff" />
              </a>
              <a
                href={SITE.social.linkedin}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="LinkedIn"
                className="ftr__social-link"
              >
                <Icon name="linkedin" size={18} color="#fff" />
              </a>
              <a
                href={SITE.social.youtube}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="YouTube"
                className="ftr__social-link"
              >
                <Icon name="youtube" size={18} color="#fff" />
              </a>
              <a
                href={SITE.social.instagram}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Instagram"
                className="ftr__social-link"
              >
                <Icon name="instagram" size={18} color="#fff" />
              </a>
            </div>
          </div>

          {/* Quick Links */}
          <div className="ftr__col ftr__col--links">
            <h3 className="ftr__col-title">{FOOTER.quickLinks.title}</h3>
            <ul className="ftr__list">
              {FOOTER.quickLinks.items.map((it) => (
                <li key={it.href}>
                  {it.external ? (
                    <a href={it.href} target="_blank" rel="noopener noreferrer">
                      {it.label}
                    </a>
                  ) : (
                    <Link href={it.href}>{it.label}</Link>
                  )}
                </li>
              ))}
            </ul>
          </div>

          {/* PSF Links */}
          <div className="ftr__col ftr__col--links">
            <h3 className="ftr__col-title">{FOOTER.psfLinks.title}</h3>
            <ul className="ftr__list">
              {FOOTER.psfLinks.items.map((it) => (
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

          {/* Contact */}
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
                <a href={`tel:${SITE.contact.phone}`}>{SITE.contact.phone}</a>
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
          <div>{t("footer.copyright").replace("{year}", year)}</div>
          <div className="ftr__bottom-links">
            <Link href="/privacy">{t("footer.privacy")}</Link>
            <Link href="/terms">{t("footer.terms")}</Link>
            <Link href="/sitemap.xml">Sitemap</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
