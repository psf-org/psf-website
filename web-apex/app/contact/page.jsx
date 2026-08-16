import PageHero from "@/components/common/PageHero";
import Section from "@/components/common/Section";
import Container from "@/components/common/Container";
import Icon from "@/components/common/Icon";
import ContactForm from "@/components/contact/ContactForm";
import { SITE } from "@/config/site";
import "@/components/contact/Contact.css";

export const metadata = {
  title: "Contact Us",
  description:
    "Reach out to PSF — office address, email, phone, and contact form.",
};

const SOCIALS = [
  { url: SITE.social.twitter, icon: "twitter", label: "Twitter" },
  { url: SITE.social.facebook, icon: "facebook", label: "Facebook" },
  { url: SITE.social.linkedin, icon: "linkedin", label: "LinkedIn" },
  { url: SITE.social.youtube, icon: "youtube", label: "YouTube" },
  { url: SITE.social.instagram, icon: "instagram", label: "Instagram" },
];

export default function ContactPage() {
  return (
    <>
      <PageHero
        title="Contact Us"
        kicker="We're listening"
        subtitle="Have a question, suggestion, or business inquiry? Reach out — we read every message."
        breadcrumb={[{ label: "Contact" }]}
      />

      <Section padding="default">
        <Container>
          <div className="ct-grid">
            <aside className="ct-info">
              <h2 className="ct-info__title">PSF Secretariat</h2>

              <ul className="ct-info__list">
                <li>
                  <Icon name="mapPin" size={20} color="#047857" />
                  <div>
                    <div className="ct-info__label">Address</div>
                    <div>{SITE.contact.address}</div>
                    <div className="ct-info__sub">{SITE.contact.poBox}</div>
                  </div>
                </li>
                <li>
                  <Icon name="mail" size={20} color="#047857" />
                  <div>
                    <div className="ct-info__label">Email</div>
                    <a href={`mailto:${SITE.contact.email}`}>
                      {SITE.contact.email}
                    </a>
                  </div>
                </li>
                <li>
                  <Icon name="phone" size={20} color="#047857" />
                  <div>
                    <div className="ct-info__label">Phone</div>
                    <a href={`tel:${SITE.contact.phone}`}>
                      {SITE.contact.phone}
                    </a>
                    <div className="ct-info__sub">
                      Toll Free: {SITE.contact.tollFree}
                    </div>
                  </div>
                </li>
              </ul>

              <div className="ct-info__map">
                <iframe
                  title="PSF Office Location"
                  src="https://www.google.com/maps?q=PSF+Rwanda,KK+34+Ave,Kigali&output=embed"
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                />
              </div>

              <div className="ct-info__social-block">
                <div className="ct-info__label ct-info__label--top">
                  FOLLOW US
                </div>
                <div className="ct-info__social">
                  {SOCIALS.map((s) => (
                    <a
                      key={s.label}
                      href={s.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={s.label}
                      className="ct-info__social-link"
                    >
                      <Icon name={s.icon} size={18} color="#fff" />
                    </a>
                  ))}
                </div>
              </div>
            </aside>

            <div className="ct-form-wrap">
              <h2>Send us a message</h2>
              <p className="ct-form-wrap__lead">
                Whether it's a question, suggestion, complaint, compliment, or
                business inquiry — we'll route it to the right team.
              </p>
              <ContactForm />
            </div>
          </div>
        </Container>
      </Section>
    </>
  );
}
