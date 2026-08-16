import Link from "next/link";
import { api } from "@/lib/api";
import PageHero from "@/components/common/PageHero";
import Section from "@/components/common/Section";
import Container from "@/components/common/Container";
import Eyebrow from "@/components/common/Eyebrow";
import Icon from "@/components/common/Icon";
import ProfileCard from "@/components/connect/ProfileCard";
import "./Connect.css";

export const metadata = {
  title: "Business Connect — Meet businesses in Rwanda",
  description:
    "Find and meet companies, institutions, and entrepreneurs doing business in Rwanda. Browse by sector, request a meeting, and PSF arranges it.",
};

export default async function ConnectLanding() {
  const [sectors, featured] = await Promise.all([
    api.connectSectors().catch(() => []),
    api
      .connectProfiles({ featured: true, size: 6 })
      .catch(() => ({ items: [] })),
  ]);

  const active = (sectors || []).filter((s) => s.profile_count > 0);
  const empty = (sectors || []).filter((s) => s.profile_count === 0);
  const ordered = [...active, ...empty];
  const totalProfiles = (sectors || []).reduce(
    (sum, s) => sum + (s.profile_count || 0),
    0,
  );

  return (
    <>
      <PageHero
        title="Business Connect"
        kicker="Meet the right people"
        subtitle="Find companies, institutions, and entrepreneurs doing business in Rwanda — then ask to meet. Both sides agree before anything is scheduled, and PSF arranges the room."
        breadcrumb={[{ label: "Business Connect" }]}
      />

      <Section padding="default">
        <Container>
          <div className="ct-actions">
            <Link href="/connect/browse" className="ct-btn ct-btn--primary">
              <Icon name="search" size={17} /> Browse businesses
            </Link>
            <Link href="/connect/register" className="ct-btn ct-btn--outline">
              <Icon name="briefcase" size={17} /> List your business
            </Link>
          </div>

          <div className="ct-how">
            {[
              {
                n: 1,
                t: "Find who you need",
                d: "Browse by sector, country, or what a business offers.",
              },
              {
                n: 2,
                t: "Ask to meet",
                d: "Send a short request explaining why. No obligation on either side.",
              },
              {
                n: 3,
                t: "They accept",
                d: "Nothing is scheduled unless the other business agrees to meet you.",
              },
              {
                n: 4,
                t: "PSF confirms",
                d: "We assign a time and venue, then text both of you the details.",
              },
            ].map((s) => (
              <div key={s.n} className="ct-how__step">
                <span className="ct-how__num">{s.n}</span>
                <h3 className="ct-how__title">{s.t}</h3>
                <p className="ct-how__text">{s.d}</p>
              </div>
            ))}
          </div>
        </Container>
      </Section>

      <Section padding="default" variant="tinted">
        <Container>
          <div className="ct-head">
            <Eyebrow>Browse by sector</Eyebrow>
            <h2 className="ct-head__title">
              {totalProfiles > 0
                ? `${totalProfiles} businesses across ${active.length} sectors`
                : "Business sectors"}
            </h2>
          </div>

          <div className="ct-sectors">
            {ordered.map((s) => (
              <Link
                key={s.sector_id}
                href={`/connect/browse?sector=${s.sector_id}`}
                className={`ct-sector ${s.profile_count === 0 ? "ct-sector--empty" : ""}`}
              >
                <span className="ct-sector__name">{s.name_en}</span>
                <span className="ct-sector__count">
                  {s.profile_count}{" "}
                  {s.profile_count === 1 ? "business" : "businesses"}
                </span>
              </Link>
            ))}
          </div>
        </Container>
      </Section>

      {(featured.items || []).length > 0 && (
        <Section padding="default">
          <Container>
            <div className="ct-head">
              <Eyebrow>Featured</Eyebrow>
              <h2 className="ct-head__title">Businesses to know</h2>
            </div>
            <div className="ct-grid">
              {featured.items.map((p) => (
                <ProfileCard key={p.profile_id} profile={p} />
              ))}
            </div>
            <div className="ct-more">
              <Link href="/connect/browse" className="ct-btn ct-btn--outline">
                See all businesses <Icon name="arrowRight" size={15} />
              </Link>
            </div>
          </Container>
        </Section>
      )}
    </>
  );
}
