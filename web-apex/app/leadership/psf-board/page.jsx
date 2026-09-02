import { api } from "@/lib/api";
import PageHero from "@/components/common/PageHero";
import Section from "@/components/common/Section";
import Container from "@/components/common/Container";
import Eyebrow from "@/components/common/Eyebrow";
import PersonCard from "@/components/leadership/PersonCard";
import PersonGrid from "@/components/leadership/PersonGrid";

export const metadata = { title: "PSF Board" };
export const revalidate = 60;

export default async function PsfBoardPage() {
  const data = await api.leadership().catch(() => ({ board: [] }));
  const board = data.board || [];

  const chair = board.filter((p) => p.position_level === 1);
  const vice = board.filter((p) => p.position_level === 2);
  const clusters = board.filter((p) => p.position_level === 3);
  const members = board.filter((p) => p.position_level >= 4);

  return (
    <>
      <PageHero
        title="PSF Board"
        kicker="Governing Body"
        subtitle="The elected Board that sets PSF's strategic direction on behalf of Rwanda's private sector."
        breadcrumb={[
          { label: "Leadership", href: "/leadership" },
          { label: "PSF Board" },
        ]}
      />
      <Section padding="default">
        <Container>
          {chair.length > 0 && (
            <div style={{ marginBottom: 56 }}>
              <div style={{ textAlign: "center", marginBottom: 24 }}>
                <Eyebrow>Chairperson</Eyebrow>
              </div>
              <div style={{ maxWidth: 340, margin: "0 auto" }}>
                <PersonCard person={chair[0]} variant="featured" />
              </div>
            </div>
          )}

          {vice.length > 0 && (
            <div style={{ marginBottom: 56 }}>
              <div style={{ textAlign: "center", marginBottom: 24 }}>
                <Eyebrow>Vice Chairpersons</Eyebrow>
              </div>
              <PersonGrid people={vice} cols={2} />
            </div>
          )}

          {clusters.length > 0 && (
            <div style={{ marginBottom: 56 }}>
              <div style={{ textAlign: "center", marginBottom: 24 }}>
                <Eyebrow>Cluster Chairpersons</Eyebrow>
              </div>
              <PersonGrid people={clusters} cols={3} />
            </div>
          )}

          {members.length > 0 && (
            <div>
              <div style={{ textAlign: "center", marginBottom: 24 }}>
                <Eyebrow>Board Members &amp; Experts</Eyebrow>
              </div>
              <PersonGrid people={members} cols={3} />
            </div>
          )}
        </Container>
      </Section>
    </>
  );
}
