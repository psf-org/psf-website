import { api } from "@/lib/api";
import PageHero from "@/components/common/PageHero";
import Section from "@/components/common/Section";
import Container from "@/components/common/Container";
import Eyebrow from "@/components/common/Eyebrow";
import PersonCard from "@/components/leadership/PersonCard";

export const metadata = { title: "PSF Management" };

const ROW_LABEL = {
  1: "Chief Executive Officer",
  2: "Executive Office",
  3: "Directors",
};

// Center the row's cards and cap width by how many there are, so a
// wrapping last row stays centered instead of left-aligned.
function rowMaxWidth(count) {
  if (count <= 1) return 340;
  if (count === 2) return 720;
  if (count === 3) return 1080;
  return "100%"; // 4-5 use auto-fit, centered by justify-content below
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
            const isCeo = r.row === 1;
            // Only render seats that have a holder — no "position open" cards.
            const held = r.slots.filter((s) => s.holder);
            if (held.length === 0) return null;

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
                    gridTemplateColumns:
                      held.length <= 1
                        ? "300px"
                        : held.length === 2
                          ? "repeat(2, 300px)"
                          : "repeat(auto-fit, 300px)",
                    gap: "var(--s-4, 20px)",
                    justifyContent: "center", // ← centers the wrapping 5th director
                    maxWidth: 1260,
                    margin: "0 auto",
                  }}
                >
                  {held.map((s) => (
                    <PersonCard
                      key={s.position_code}
                      person={s.holder}
                      variant={r.row === 1 ? "featured" : "default"}
                    />
                  ))}
                </div>
              </div>
            );
          })}
        </Container>
      </Section>
    </>
  );
}
