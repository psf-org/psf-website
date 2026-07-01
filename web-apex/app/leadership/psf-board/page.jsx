import PageHero from "@/components/common/PageHero";
import Section from "@/components/common/Section";
import Container from "@/components/common/Container";
import Eyebrow from "@/components/common/Eyebrow";
import PersonCard from "@/components/leadership/PersonCard";
import PersonGrid from "@/components/leadership/PersonGrid";
import { PSF_BOARD } from "@/config/leadership";

export const metadata = { title: "PSF Board" };

export default function PsfBoardPage() {
  return (
    <>
      <PageHero
        title="PSF Board"
        kicker="PSF Board Members"
        breadcrumb={[
          { label: "Leadership", href: "/leadership" },
          { label: "PSF Board" },
        ]}
      />

      <Section padding="default">
        <Container>
          {/* Chairperson + Vice Chairs */}
          {(PSF_BOARD.chairperson || PSF_BOARD.viceChairs?.length > 0) && (
            <div style={{ marginBottom: "var(--s-7)" }}>
              <div style={{ textAlign: "center", marginBottom: "var(--s-5)" }}>
                <Eyebrow>Chairmanship</Eyebrow>
              </div>
              <PersonGrid
                people={[
                  PSF_BOARD.chairperson,
                  ...(PSF_BOARD.viceChairs || []),
                ]}
                cols={3}
              />
            </div>
          )}

          {/* CEO highlight */}
          {PSF_BOARD.ceo && (
            <div style={{ marginBottom: "var(--s-7)" }}>
              <div style={{ textAlign: "center", marginBottom: "var(--s-5)" }}>
                <Eyebrow>Chief Executive Officer</Eyebrow>
              </div>
              <div style={{ maxWidth: 320, margin: "0 auto" }}>
                <PersonCard person={PSF_BOARD.ceo} variant="featured" />
              </div>
            </div>
          )}

          {/* Cluster chairpersons */}
          {PSF_BOARD.clusterChairs?.length > 0 && (
            <div style={{ marginBottom: "var(--s-7)" }}>
              <div style={{ textAlign: "center", marginBottom: "var(--s-5)" }}>
                <Eyebrow>Cluster Chairpersons</Eyebrow>
              </div>
              <PersonGrid people={PSF_BOARD.clusterChairs} cols={3} />
            </div>
          )}

          {/* Expert / additional members */}
          {PSF_BOARD.experts?.length > 0 && (
            <div>
              <div style={{ textAlign: "center", marginBottom: "var(--s-5)" }}>
                <Eyebrow>Expert Members</Eyebrow>
              </div>
              <PersonGrid people={PSF_BOARD.experts} cols={3} />
            </div>
          )}
        </Container>
      </Section>
    </>
  );
}
