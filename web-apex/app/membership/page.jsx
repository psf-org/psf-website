import Link from "next/link";
import PageHero from "@/components/common/PageHero";
import Section from "@/components/common/Section";
import Container from "@/components/common/Container";
import Eyebrow from "@/components/common/Eyebrow";
import Button from "@/components/common/Button";
import Icon from "@/components/common/Icon";
import { SITE } from "@/config/site";
import { HOW_TO_APPLY, HOW_TO_APPLY_FR, MEMBERSHIP_NOTE, MEMBERSHIP_NOTE_FR, MEMBERSHIP_FR, publishedCategories } from "@/config/membership";
import L from "@/components/common/L";
import ApplyOnline from "@/components/services/ApplyOnline";
import "./membership.css";

export const metadata = {
  title: "Membership",
  description:
    "PSF membership categories — Golden Circle, Indashyikirwa and Ordinary — what each offers and how to apply.",
};

export default function MembershipIndex() {
  return (
    <>
      <PageHero
        title={<L en="Membership" fr="Adhésion" />}
        kicker={<L en="Join PSF" fr="Rejoindre la PSF" />}
        subtitle={<L en="Join the federation that represents Rwanda's business community: through your sector, as a district champion, or in the Golden Circle." fr="Rejoignez la fédération qui représente le monde des affaires rwandais : par votre secteur, comme champion de district ou dans le Golden Circle." />}
        breadcrumb={[{ label: "Membership" }]}
      />

      <Section padding="default">
        <Container>
          <div
            style={{
              display: "grid",
              gap: "var(--s-5)",
              gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
              marginBottom: "var(--s-7)",
            }}
          >
            {publishedCategories().map(([slug, m]) => (
              <Link
                key={slug}
                href={`/membership/${slug}`}
                style={{
                  background: "white",
                  border: "1px solid var(--psf-ink-100)",
                  borderTop: `4px solid ${m.accent}`,
                  borderRadius: "var(--radius-lg)",
                  padding: "var(--s-5)",
                  color: "inherit",
                  transition: "transform 0.18s, box-shadow 0.18s",
                  display: "flex",
                  flexDirection: "column",
                }}
              >
                <div
                  style={{
                    width: 56,
                    height: 56,
                    background: m.accent + "20",
                    borderRadius: "var(--radius)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    marginBottom: "var(--s-3)",
                  }}
                >
                  <Icon name={m.icon} size={28} color={m.accent} />
                </div>
                <Eyebrow color={m.accent}><L en={m.kicker} fr={MEMBERSHIP_FR[slug]?.kicker} /></Eyebrow>
                <h3 style={{ margin: "8px 0", color: "var(--psf-ink-900)" }}>
                  <L en={m.title} fr={MEMBERSHIP_FR[slug]?.title} />
                </h3>
                <p
                  style={{
                    fontSize: 14,
                    color: "var(--psf-ink-600)",
                    marginBottom: "var(--s-3)",
                    flex: 1,
                  }}
                >
                  <L en={m.forWho} fr={MEMBERSHIP_FR[slug]?.forWho} />
                </p>
                <p style={{ fontSize: 14, fontWeight: 700, color: "var(--psf-ink-800)", marginBottom: "var(--s-3)" }}><L en={m.fee} fr={MEMBERSHIP_FR[slug]?.fee} /></p>
                <div
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                    fontSize: 13,
                    fontWeight: 600,
                    color: m.accent,
                  }}
                >
                  <L en="Learn more" fr="En savoir plus" /> <Icon name="arrowRight" size={14} />
                </div>
              </Link>
            ))}
          </div>

          {/* GUIDE-031-Fix3: "How to apply" first, then the online recommendation requests for members */}
          <div id="how-to-apply" className="mhow">
            <div className="mhow__head">
              <h2><L en="How to apply" fr="Comment adhérer" /></h2>
              <p><L en="Six steps, usually done in a single visit to the PSF office." fr="Six étapes, souvent faites en une seule visite au bureau de la PSF." /></p>
            </div>
            <ol className="mhow__steps">
              {HOW_TO_APPLY.map((step, n) => (
                <li key={step}><span className="mhow__n">{n + 1}</span><span><L en={step} fr={HOW_TO_APPLY_FR[n]} /></span></li>
              ))}
            </ol>
            <p className="mhow__note"><L en={MEMBERSHIP_NOTE} fr={MEMBERSHIP_NOTE_FR} /></p>
            <div className="mhow__ctas">
              {SITE.apply.external && (
                <Button href={SITE.apply.href} external variant="orange" size="lg" iconRight={<Icon name="arrowUpRight" size={18} />}>
                  <L en="Apply online" fr="Adhérer en ligne" />
                </Button>
              )}
              <Button href="/contact" variant="outline" size="lg"><L en="Contact the membership office" fr="Contacter le service des adhésions" /></Button>
            </div>
          </div>

          <div className="mhow__apply">
            <ApplyOnline id="apply-online" more
              title={<L en="Members: apply online for a recommendation" fr="Membres : demandez une recommandation en ligne" />} />
          </div>
        </Container>
      </Section>
    </>
  );
}
