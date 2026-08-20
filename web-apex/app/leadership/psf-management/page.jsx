import { api } from "@/lib/api";
import PageHero from "@/components/common/PageHero";
import Section from "@/components/common/Section";
import Container from "@/components/common/Container";
import Eyebrow from "@/components/common/Eyebrow";
import PersonCard from "@/components/leadership/PersonCard";
import PersonGrid from "@/components/leadership/PersonGrid";

export const metadata = { title: "PSF Management" };

const ROW_LABEL = {
  1: "Chief Executive Officer",
  2: "Executive Office",
  3: "Directors",
};

function gridCols(n) {
  if (n <= 1) return "1fr";
  if (n === 2) return "repeat(2, minmax(0, 1fr))";
  return "repeat(auto-fit, minmax(230px, 1fr))";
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
        kicker="Senior Leadership"
        subtitle="The team running PSF's day-to-day operations across finance, advocacy, services, and member relations."
        breadcrumb={[
          { label: "Leadership", href: "/leadership" },
          { label: "PSF Management" },
        ]}
      />

      <Section padding="default">
        <Container>
          {rows.map((r) => {
            const isCeo = r.row === 1;
            return (
              <div key={r.row} style={{ marginBottom: "var(--s-7)" }}>
                <div
                  style={{ textAlign: "center", marginBottom: "var(--s-5)" }}
                >
                  <Eyebrow>{ROW_LABEL[r.row] || `Row ${r.row}`}</Eyebrow>
                </div>
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: gridCols(r.slots.length),
                    gap: "var(--s-4)",
                    maxWidth: isCeo ? 330 : r.slots.length === 2 ? 680 : "100%",
                    margin: "0 auto",
                  }}
                >
                  {r.slots.map((s) =>
                    s.holder ? (
                      <PersonCard
                        key={s.position_code}
                        person={s.holder}
                        variant={isCeo ? "featured" : "default"}
                      />
                    ) : (
                      <PersonCard
                        key={s.position_code}
                        vacant
                        vacantTitle={s.position_name}
                      />
                    ),
                  )}
                </div>
              </div>
            );
          })}

          {extra.length > 0 && (
            <div>
              <div style={{ textAlign: "center", marginBottom: "var(--s-5)" }}>
                <Eyebrow>Senior Management</Eyebrow>
              </div>
              <PersonGrid people={extra} cols={3} />
            </div>
          )}
        </Container>
      </Section>
    </>
  );
}
