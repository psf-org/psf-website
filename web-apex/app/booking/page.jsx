import Link from "next/link";
import PageHero from "@/components/common/PageHero";
import Section from "@/components/common/Section";
import Container from "@/components/common/Container";
import Icon from "@/components/common/Icon";
import { SITE } from "@/config/site";
import "./Booking.css";

export const metadata = {
  title: "Booking & Register",
  description:
    "Apply for PSF membership, book an Expo stand, or schedule an appointment.",
};

const OPTIONS = [
  {
    key: "member",
    title: "Become a Member",
    blurb:
      "Apply for PSF membership through the Members Portal. Join 3,500+ businesses shaping Rwanda's economic future.",
    href: SITE.membersUrl,
    external: true,
    icon: "users",
    accent: "#10b981",
    cta: "Apply now",
    badge: null,
  },
  {
    key: "stand",
    title: "Book Expo Stand",
    blurb:
      "Reserve a stand at the next PSF exhibition — RITF Expo, sector showcases, and provincial trade fairs.",
    href: SITE.bookingUrl,
    external: true,
    icon: "calendar",
    accent: "#f97316",
    cta: "Book stand",
    badge: null,
  },
  {
    key: "appointment",
    title: "Business Connect",
    blurb:
      "Find businesses in Rwanda and abroad, then request a meeting. B2B, B2G, and G2B — both sides agree before PSF arranges the room.",
    href: "/connect",
    external: false,
    icon: "users",
    accent: "#8b5cf6",
    cta: "Explore Business Connect",
    badge: null,
  },
];

export default function BookingLanding() {
  return (
    <>
      <PageHero
        title="Booking & Register"
        kicker="Get started"
        subtitle="Three ways to engage with PSF — apply for membership, reserve exhibition space, or schedule a meeting."
        breadcrumb={[{ label: "Booking & Register" }]}
      />

      <Section padding="default">
        <Container>
          <div className="bk-options">
            {OPTIONS.map((o) => {
              const inner = (
                <>
                  <div
                    className="bk-option__icon"
                    style={{ background: `${o.accent}20` }}
                  >
                    <Icon name={o.icon} size={32} color={o.accent} />
                  </div>

                  <h2 className="bk-option__title">
                    {o.title}
                    {o.badge && (
                      <span className="bk-option__badge">{o.badge}</span>
                    )}
                  </h2>

                  <p className="bk-option__blurb">{o.blurb}</p>

                  <span className="bk-option__cta" style={{ color: o.accent }}>
                    {o.cta}{" "}
                    <Icon
                      name={o.external ? "arrowUpRight" : "arrowRight"}
                      size={16}
                    />
                  </span>
                </>
              );

              if (o.external) {
                return (
                  <a
                    key={o.key}
                    href={o.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="bk-option"
                    style={{ borderTopColor: o.accent }}
                  >
                    {inner}
                  </a>
                );
              }
              return (
                <Link
                  key={o.key}
                  href={o.href}
                  className="bk-option"
                  style={{ borderTopColor: o.accent }}
                >
                  {inner}
                </Link>
              );
            })}
          </div>
        </Container>
      </Section>
    </>
  );
}
