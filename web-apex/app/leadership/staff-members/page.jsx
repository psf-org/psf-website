import PageHero from "@/components/common/PageHero";
import Section from "@/components/common/Section";
import Container from "@/components/common/Container";
import PersonGrid from "@/components/leadership/PersonGrid";
import { PSF_STAFF } from "@/config/leadership";

export const metadata = { title: "Staff Members" };

export default function StaffMembersPage() {
  return (
    <>
      <PageHero
        title="Staff Members"
        kicker="Department Heads"
        subtitle="Heads of clusters, departments, and operational units."
        breadcrumb={[
          { label: "Leadership", href: "/leadership" },
          { label: "Staff Members" },
        ]}
      />

      <Section padding="default">
        <Container>
          {PSF_STAFF.length === 0 ? (
            <div
              style={{
                textAlign: "center",
                padding: "var(--s-7)",
                color: "var(--psf-ink-500)",
              }}
            >
              Staff member profiles are being prepared. As of v1.0, this page
              will be populated from the accounts module once department heads
              have approved their public profiles.
            </div>
          ) : (
            <PersonGrid people={PSF_STAFF} cols={3} />
          )}
        </Container>
      </Section>
    </>
  );
}
