import { api } from "@/lib/api";
import PageHero from "@/components/common/PageHero";
import Section from "@/components/common/Section";
import Container from "@/components/common/Container";
import Eyebrow from "@/components/common/Eyebrow";
import PersonCard from "@/components/leadership/PersonCard";

export const metadata = { title: "PSF Management" };
export const revalidate = 60;

const DEPUTY_RE = /deputy/i;

function titleOf(p) {
  return [p.title, p.title_override, p.position_name, p.position]
    .filter(Boolean)
    .join(" ");
}

function holdersOf(row) {
  return (row?.slots || []).filter((s) => s.holder).map((s) => s.holder);
}

function uniqueByUser(list) {
  const seen = new Set();
  return list.filter((p) => {
    const k = p.user_id || p.username || p.name;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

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
          key={p.user_id || p.position_code || p.username}
          person={p}
          variant={featured ? "featured" : "default"}
        />
      ))}
    </div>
  );
}

function Tier({ label, people, featured = false }) {
  if (!people || people.length === 0) return null;
  return (
    <div style={{ marginBottom: 56 }}>
      <div style={{ textAlign: "center", marginBottom: 24 }}>
        <Eyebrow>{label}</Eyebrow>
      </div>
      <CenteredRow people={people} featured={featured} />
    </div>
  );
}

export default async function PsfManagementPage() {
  const data = await api
    .leadership()
    .catch(() => ({ management: { rows: [], extra: [] } }));
  const rows = data.management?.rows || [];
  const extra = data.management?.extra || [];
  const rowNo = (n) => rows.find((r) => r.row === n);

  const ceo = holdersOf(rowNo(1));
  const deputies = uniqueByUser([
    ...holdersOf(rowNo(2)).filter((p) => DEPUTY_RE.test(titleOf(p))),
    ...extra.filter((p) => DEPUTY_RE.test(titleOf(p))),
  ]);
  const directors = holdersOf(rowNo(3));
  const deputyIds = new Set(deputies.map((p) => p.user_id || p.username));
  const seniors = extra.filter(
    (p) =>
      !DEPUTY_RE.test(titleOf(p)) && !deputyIds.has(p.user_id || p.username),
  );

  const nothing =
    ceo.length + deputies.length + directors.length + seniors.length === 0;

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
          {nothing ? (
            <p
              style={{
                textAlign: "center",
                color: "var(--psf-ink-500, #64748b)",
              }}
            >
              Management profiles are being updated. Please check back shortly.
            </p>
          ) : (
            <>
              <Tier label="Chief Executive Officer" people={ceo} featured />
              <Tier
                label={
                  deputies.length > 1
                    ? "Deputy Chief Executive Officers"
                    : "Deputy Chief Executive Officer"
                }
                people={deputies}
              />
              <Tier label="Directors" people={directors} />
              <Tier label="Senior Management" people={seniors} />
            </>
          )}
        </Container>
      </Section>
    </>
  );
}
