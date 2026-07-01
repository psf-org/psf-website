import Link from "next/link";
import PageHero from "@/components/common/PageHero";
import Section from "@/components/common/Section";
import Container from "@/components/common/Container";
import Icon from "@/components/common/Icon";
import { PSF_BOARD, PSF_MANAGEMENT, PSF_STAFF } from "@/config/leadership";

export const metadata = {
  title: "Leadership",
  description:
    "Meet the PSF Board, Management, and staff who lead Rwanda's private sector body.",
};

const SECTIONS = [
  {
    href: "/leadership/psf-board",
    label: "PSF Board",
    count: () =>
      2 +
      (PSF_BOARD.viceChairs?.length || 0) +
      (PSF_BOARD.clusterChairs?.length || 0) +
      (PSF_BOARD.experts?.length || 0),
    blurb: "Chairperson, Vice Chairs, CEO, Cluster Chairs, and Expert members.",
  },
  {
    href: "/leadership/psf-management",
    label: "PSF Management",
    count: () => PSF_MANAGEMENT.length,
    blurb: "Senior leadership running PSF's operations.",
  },
  {
    href: "/leadership/staff-members",
    label: "Staff Members",
    count: () => PSF_STAFF.length,
    blurb: "Heads of departments and clusters.",
  },
];

export default function LeadershipIndex() {
  return (
    <>
      <PageHero
        title="Leadership"
        kicker="Who runs PSF"
        subtitle="The Board, Management, and Staff who lead Rwanda's apex private-sector body."
        breadcrumb={[{ label: "Leadership" }]}
      />

      <Section padding="default">
        <Container>
          <div
            style={{
              display: "grid",
              gap: "var(--s-5)",
              gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
              maxWidth: 960,
              margin: "0 auto",
            }}
          >
            {SECTIONS.map((s) => (
              <Link
                key={s.href}
                href={s.href}
                style={{
                  background: "white",
                  border: "1px solid var(--psf-ink-100)",
                  borderRadius: "var(--radius-lg)",
                  padding: "var(--s-6)",
                  transition: "transform 0.18s, box-shadow 0.18s",
                  color: "inherit",
                  textAlign: "center",
                }}
              >
                <Icon name="users" size={40} color="#10b981" />
                <h2 style={{ marginTop: 12, color: "var(--psf-green-700)" }}>
                  {s.label}
                </h2>
                <p
                  style={{
                    color: "var(--psf-ink-600)",
                    margin: "8px 0",
                    fontSize: 14,
                  }}
                >
                  {s.blurb}
                </p>
                <div style={{ fontSize: 12, color: "var(--psf-ink-500)" }}>
                  {s.count()} members
                </div>
              </Link>
            ))}
          </div>
        </Container>
      </Section>
    </>
  );
}
