import { api } from "@/lib/api";
import PageHero from "@/components/common/PageHero";
import Section from "@/components/common/Section";
import Container from "@/components/common/Container";
import PersonGrid from "@/components/leadership/PersonGrid";
import "./StaffMembers.css";

export const metadata = { title: "Staff Members" };

export default async function StaffMembersPage() {
  const data = await api.leadership().catch(() => ({ staff: { groups: [] } }));
  const groups = data.staff?.groups || [];

  return (
    <>
      <PageHero
        title="Staff Members"
        kicker="The PSF Team"
        subtitle="The people delivering PSF's programs and member services, grouped by department."
        breadcrumb={[
          { label: "Leadership", href: "/leadership" },
          { label: "Staff Members" },
        ]}
      />

      <Section padding="default">
        <Container>
          {groups.length === 0 ? (
            <div
              style={{
                textAlign: "center",
                padding: "var(--s-7)",
                color: "var(--psf-ink-500)",
              }}
            >
              Staff profiles are being prepared.
            </div>
          ) : (
            groups.map((g) => (
              <div key={g.department} className="sm-group">
                <div className="sm-group__head">
                  <h2 className="sm-group__title">{g.department}</h2>
                  {g.acronym && (
                    <span className="sm-group__acronym">{g.acronym}</span>
                  )}
                  <span className="sm-group__count">
                    {g.people.length}{" "}
                    {g.people.length === 1 ? "person" : "people"}
                  </span>
                </div>
                <PersonGrid people={g.people} cols={3} />
              </div>
            ))
          )}
        </Container>
      </Section>
    </>
  );
}
