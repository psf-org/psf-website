import PageHero from "@/components/common/PageHero";
import Section from "@/components/common/Section";
import Container from "@/components/common/Container";
import PersonGrid from "@/components/leadership/PersonGrid";
import { PSF_MANAGEMENT } from "@/config/leadership";

export const metadata = { title: "PSF Management" };

export default function PsfManagementPage() {
  return (
    <>
      <PageHero
        title="PSF Management"
        kicker="Senior Leadership"
        subtitle="The team running PSF's day-to-day operations across finance, advocacy, services, and member relations."
        breadcrumb={[
          { label: "Leadership", href: "/leadership" },
          { label: "PSF Management" },
        ]}
      />

      <Section padding="default">
        <Container>
          {PSF_MANAGEMENT.length === 0 ? (
            <div
              style={{
                textAlign: "center",
                padding: "var(--s-7)",
                color: "var(--psf-ink-500)",
              }}
            >
              Management team profiles are being prepared by the Communications
              team. Check back soon.
            </div>
          ) : (
            <PersonGrid people={PSF_MANAGEMENT} cols={3} />
          )}
        </Container>
      </Section>
    </>
  );
}
