import { api } from "@/lib/api";
import PageHero from "@/components/common/PageHero";
import Section from "@/components/common/Section";
import Container from "@/components/common/Container";
import Eyebrow from "@/components/common/Eyebrow";
import PersonCard from "@/components/leadership/PersonCard";

export const metadata = { title: "PSF Management" };
export const revalidate = 60;

const ROW_LABEL = {
  1: "Chief Executive Officer",
  2: "Executive Office",
  3: "Directors",
};

function CenteredRow({ people, featured = false }) {
  const n = people.length;
  if (n === 0) return null;
  const cols =
    n === 1
      ? "300px"
      : n === 2
        ? "repeat(2, 300px)"
        : "repeat(auto-fit, 300px)";
  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: cols,
        gap: 24,
        justifyContent: "center",
        maxWidth: 1272,
        margin: "0 auto",
      }}
    >
      {people.map((p) => (
        <PersonCard
          key={p.position_code || p.user_id}
          person={p}
          variant={featured ? "featured" : "default"}
        />
      ))}
    </div>
  );
}

export default async function PsfManagementPage() {
  const data = await api
    .leadership()
    .catch(() => ({ management: { rows: [], extra: [] } }));
  const rows = data.management?.rows || [];
  const extra = data.management?.extra || [];

  return (
    <>
      <PageHero
        title="PSF Management"
        kicker="Senior Management"
        subtitle="The team running PSF's day-to-day operations across finance, advocacy, services, and member relations."
        breadcrumb={[
          { label: "Leadership", href: "/leadership" },
          { label: "PSF Management" },
        ]}
      />
      <Section padding="default">
        <Container>
          {rows.map((r) => {
            const held = (r.slots || [])
              .filter((s) => s.holder)
              .map((s) => s.holder);
            if (held.length === 0) return null;
            return (
              <div key={r.row} style={{ marginBottom: 56 }}>
                <div style={{ textAlign: "center", marginBottom: 24 }}>
                  <Eyebrow>{ROW_LABEL[r.row] || `Row ${r.row}`}</Eyebrow>
                </div>
                <CenteredRow people={held} featured={r.row === 1} />
              </div>
            );
          })}

          {extra.length > 0 && (
            <div style={{ marginBottom: 24 }}>
              <div style={{ textAlign: "center", marginBottom: 24 }}>
                <Eyebrow>Senior Management</Eyebrow>
              </div>
              <CenteredRow people={extra} />
            </div>
          )}
        </Container>
      </Section>
    </>
  );
}
