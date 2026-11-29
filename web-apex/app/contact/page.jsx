import Link from "next/link";
import PageHero from "@/components/common/PageHero";
import Section from "@/components/common/Section";
import Icon from "@/components/common/Icon";
import ContactForm from "@/components/contact/ContactForm";
import { SITE } from "@/config/site";
import "@/components/contact/Contact.css";
import "./ContactPage.css";

export const metadata = {
  title: "Contact us",
  description: "Call, email or visit the Private Sector Federation in Kigali, or send us a message and the right team will answer.",
};

const C = SITE.contact;
const tel = (p) => `tel:${p.replace(/[^\d+]/g, "")}`;
const WAYS = [
  { icon: "phone", label: "Call us", value: C.phone, href: tel(C.phone), note: "Monday to Friday, 7:00–17:00" },
  { icon: "phone", label: "Toll-free", value: C.tollFree, href: `tel:${C.tollFree}`, note: SITE.features.ussd ? `Free from any Rwandan network · USSD ${C.ussd}` : "Free from any Rwandan network" },
  { icon: "mail", label: "Email", value: C.email, href: `mailto:${C.email}`, note: "We reply within two working days" },
  { icon: "mapPin", label: "Visit", value: C.address, href: "https://www.google.com/maps?q=PSF+Rwanda,KK+34+Ave,Kigali", note: C.poBox },
];
const HELP = [
  ["Joining PSF or renewing", "Membership categories, fees and benefits.", "/membership"],
  ["Meeting buyers and partners", "Book B2B meetings and find businesses.", "/connect"],
  ["Trade missions and expos", "Upcoming missions, fairs and registration.", "/trade-missions"],
  ["A problem blocking your business", "Report it; PSF raises it with government.", "/feedback"],
  ["Media and publications", "Press releases, newsletters and reports.", "/publications"],
  ["Our people", "Board, management and cluster leaders.", "/leadership"],
];
const SOCIALS = [["twitter", "X (Twitter)"], ["facebook", "Facebook"], ["linkedin", "LinkedIn"], ["youtube", "YouTube"], ["instagram", "Instagram"]]
  .filter(([k]) => SITE.social?.[k]).map(([k, l]) => ({ url: SITE.social[k], icon: k, label: l }));

export default function ContactPage() {
  return (
    <>
      <PageHero kicker="Contact" title="Talk to PSF" subtitle="Call, write or visit us. Tell us what you need and the right team will get back to you." breadcrumb={[{ label: "Contact" }]} />
      <Section padding="tight">
        <div className="cp-ways">
          {WAYS.map((w) => (
            <a key={w.label} href={w.href} className="cp-way" {...(w.href.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
              <span className="cp-way__icon"><Icon name={w.icon} size={20} color="#fff" /></span>
              <span className="cp-way__label">{w.label}</span>
              <b className="cp-way__value">{w.value}</b>
              <small>{w.note}</small>
            </a>
          ))}
        </div>
      </Section>
      <Section padding="default">
        <div className="cp-main">
          <div className="cp-form">
            <h2>Send us a message</h2>
            <p>Choose a topic so your message reaches the right desk first time.</p>
            <ContactForm />
          </div>
          <aside className="cp-side">
            <div className="cp-map">
              <iframe title="PSF head office on the map" src="https://www.google.com/maps?q=PSF+Rwanda,KK+34+Ave,Kigali&output=embed" loading="lazy" referrerPolicy="no-referrer-when-downgrade" />
            </div>
            <div className="cp-card">
              <h3>Head office</h3>
              <p>{C.address}<br />{C.poBox}</p>
              <p className="cp-muted">Open Monday to Friday, 7:00–17:00. Closed on public holidays.</p>
            </div>
            {SOCIALS.length > 0 && (
              <div className="cp-card">
                <h3>Follow PSF</h3>
                <div className="cp-socials">
                  {SOCIALS.map((s) => <a key={s.icon} href={s.url} target="_blank" rel="noopener noreferrer" aria-label={s.label}><Icon name={s.icon} size={18} /></a>)}
                </div>
              </div>
            )}
          </aside>
        </div>
      </Section>
      <Section variant="tinted" padding="default">
        <h2 className="cp-h2">Who can help you</h2>
        <div className="cp-help">
          {HELP.map(([t, d, href]) => (
            <Link key={href} href={href} className="cp-help__item">
              <b>{t}</b><span>{d}</span><Icon name="arrowRight" size={16} />
            </Link>
          ))}
        </div>
      </Section>
    </>
  );
}
