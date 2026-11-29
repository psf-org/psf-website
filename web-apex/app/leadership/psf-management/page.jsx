import { api } from "@/lib/api";
import PageHero from "@/components/common/PageHero";
import Section from "@/components/common/Section";
import Container from "@/components/common/Container";
import Eyebrow from "@/components/common/Eyebrow";
import PersonCard from "@/components/leadership/PersonCard";
import "@/components/leadership/PersonGrid.css";

export const metadata = { title: "PSF Management" };
export const revalidate = 60;

// Sections come from the API (positions.metadata.leadership_tier, edited in Admin → Positions).
const PLURAL = {
  deputy: "Deputy Chief Executive Officers",
  executive: "Executive Office",
  director: "Directors",
  senior: "Senior Management",
};

function tiersOf(data) {
  const m = data?.management || {};
  if (Array.isArray(m.tiers)) return m.tiers;
  // Older API: rebuild sections from rows/extra.
  const row = (n) => (m.rows || []).find((r) => r.row === n)?.slots?.filter((s) => s.holder).map((s) => s.holder) || [];
  return [
    { key: "ceo", label: "Chief Executive Officer", people: row(1) },
    { key: "executive", label: "Executive Office", people: row(2) },
    { key: "director", label: "Directors", people: row(3) },
    { key: "senior", label: "Senior Management", people: m.extra || [] },
  ];
}

function Tier({ tier }) {
  const { key, label, people } = tier;
  if (!people?.length) return null;
  const title = people.length > 1 && PLURAL[key] ? PLURAL[key] : label;
  const cols = Math.min(Math.max(people.length, 1), key === "ceo" ? 1 : 3);
  return (
    <section className="mgmt-tier" aria-labelledby={`tier-${key}`}>
      <div className="mgmt-tier__head">
        <Eyebrow>{title}</Eyebrow>
      </div>
      <div className={`pg pg--cols-${cols}`} id={`tier-${key}`}>
        {people.map((p) => (
          <PersonCard key={p.user_id || p.username} person={p} featured={key === "ceo"} />
        ))}
      </div>
    </section>
  );
}

export default async function PsfManagementPage() {
  const data = await api.leadership().catch(() => null);
  const tiers = tiersOf(data);
  const people = (key) => tiers.find((t) => t.key === key)?.people || [];
  const top = [...people("ceo"), ...people("deputy")];
  const nothing = tiers.filter((t) => t.key !== "executive").every((t) => !t.people?.length);

  return (
    <>
      <PageHero
        title="PSF Management"
        kicker="Leadership"
        subtitle="The team running PSF's day-to-day work: the Chief Executive Officer, the Deputy CEO, the directors of each department and institute, and senior management."
        breadcrumb={[{ label: "Leadership", href: "/leadership" }, { label: "PSF Management" }]}
      />
      <Section padding="default">
        <Container>
          {nothing ? (
            <p className="mgmt-empty">Management profiles are being updated. Please check back shortly.</p>
          ) : (
            <>
              {/* CEO first, then the Deputy CEO, on one row. The CAO and COO seats are no longer used ("executive" is not shown). */}
              {top.length > 0 && (
                <section className="mgmt-tier mgmt-top" aria-label="Chief Executive Officer and Deputy">
                  <div className={`pg pg--cols-${Math.min(top.length, 2)}`}>
                    {top.map((p) => <PersonCard key={p.user_id || p.username} person={p} variant="lead" />)}
                  </div>
                </section>
              )}
              {tiers.filter((t) => !["ceo", "deputy", "executive"].includes(t.key)).map((t) => <Tier key={t.key} tier={t} />)}
            </>
          )}
        </Container>
      </Section>
    </>
  );
}
