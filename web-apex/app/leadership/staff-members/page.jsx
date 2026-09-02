import { api } from "@/lib/api";
import PageHero from "@/components/common/PageHero";
import Section from "@/components/common/Section";
import Container from "@/components/common/Container";
import Eyebrow from "@/components/common/Eyebrow";
import PersonGrid from "@/components/leadership/PersonGrid";
import "./StaffMembers.css";

export const metadata = { title: "Staff Members" };
export const revalidate = 60;

export default async function StaffMembersPage() {
  const data = await api.leadership().catch(() => ({ staff: { groups: [] } }));
  const groups = data.staff?.groups || [];

  return (
    <>
      <PageHero
        title="Staff Members"
        kicker="Our Team"
        subtitle="The professionals delivering PSF's mission across departments and regions."
        breadcrumb={[
          { label: "Leadership", href: "/leadership" },
          { label: "Staff Members" },
        ]}
      />
      <Section padding="default">
        <Container>
          {groups.length === 0 && (
            <p style={{ textAlign: "center", color: "var(--psf-ink-500)" }}>
              Team directory coming soon.
            </p>
          )}

          {groups.map((g) => (
            <div key={g.department} className="staff-dept">
              <h2 className="staff-dept__title">{g.department}</h2>

              {g.subgroups.map((sg) => (
                <div key={sg.key} className="staff-sub">
                  <div style={{ textAlign: "center", marginBottom: 20 }}>
                    <Eyebrow>{sg.label}</Eyebrow>
                  </div>
                  <PersonGrid people={sg.people} cols={3} />
                </div>
              ))}
            </div>
          ))}
        </Container>
      </Section>
    </>
  );
}
