import Image from "next/image";
import PageHero from "@/components/common/PageHero";
import Section from "@/components/common/Section";
import Container from "@/components/common/Container";
import ContentArticle from "@/components/common/ContentArticle";
import Icon from "@/components/common/Icon";
import TradeMissionRegisterForm from "./TradeMissionRegisterForm";
import "./TradeMission.css";

const LONG = { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Kigali" };
const fmt = (d) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-GB", LONG);

function Fact({ icon, label, children, urgent }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd className={urgent ? "is-urgent" : undefined}>
        <Icon name={icon} size={16} color={urgent ? "#b45a12" : "#1a7a3f"} />
        <span>{children}</span>
      </dd>
    </div>
  );
}

function Registration({ m, slug, token }) {
  // GUIDE-024: the PSF form (built from the mission's own questions) is used unless HR chose a Google Form.
  if (m.form_mode === "google" && m.google_form_url && m.status === "open") {
    const embed = m.google_form_url.includes("docs.google.com/forms/")
      ? `${m.google_form_url.split("?")[0].replace(/\/(viewform|edit)$/, "")}/viewform?embedded=true` : null;
    return (
      <div className="tm-gform">
        <a className="tm-cta" href={m.google_form_url} target="_blank" rel="noopener noreferrer">
          Open the application form <Icon name="arrowUpRight" size={18} />
        </a>
        {embed && <iframe className="tm-gform__frame" src={embed} title={`Application: ${m.title_en}`} loading="lazy" />}
      </div>
    );
  }
  if (m.accepts_registrations) return <TradeMissionRegisterForm slug={slug} token={token} missionTitle={m.title_en} fields={m.form_fields} startOpen />;
  if (m.registration_url && m.status === "open") {
    return (
      <a className="tm-cta" href={m.registration_url} target="_blank" rel="noopener noreferrer">
        Register on the organiser's site <Icon name="arrowUpRight" size={18} />
      </a>
    );
  }
  const reason = m.status === "open" ? "The registration deadline has passed." : `This mission is ${m.status}.`;
  return <p className="tm-closed">{reason} For questions, email secretariat@psf.org.rw.</p>;
}

export default function MissionDetail({ m, token }) {
  const place = [m.destination_city, m.destination_country].filter(Boolean).join(", ");
  const seats = m.max_participants ? Math.min(100, Math.round((m.current_participants / m.max_participants) * 100)) : null;
  const crumbs = token ? [{ label: "Private invitation" }] : [{ label: "Trade Missions", href: "/trade-missions" }, { label: m.title_en }];

  return (
    <>
      <PageHero title={m.title_en} kicker={`${m.country_flag_emoji ? `${m.country_flag_emoji} ` : ""}${place}`} subtitle={m.summary_en} breadcrumb={crumbs} />
      <Section padding="default">
        <Container>
          <div className="tm-detail">
            <div>
              {m.cover_image_path && (
                <div className="tm-detail__cover">
                  <Image src={m.cover_image_path} alt={m.title_en} fill sizes="(max-width: 1024px) 100vw, 60vw" style={{ objectFit: "cover" }} priority />
                </div>
              )}
              {m.content_en && <ContentArticle markdown={m.content_en} maxWidth="100%" />}
              {m.target_industries?.length > 0 && (
                <section style={{ marginTop: "var(--s-6)" }}>
                  <h2 style={{ fontSize: 20 }}>Sectors this mission targets</h2>
                  <div className="tm-detail__tags">
                    {m.target_industries.map((i) => <span key={i} className="tm-detail__tag">{i}</span>)}
                  </div>
                </section>
              )}
            </div>
            <aside className="tm-detail__aside">
              {m.is_private && (
                <div className="tm-private">
                  <Icon name="info" size={18} color="#b45a12" />
                  <div><strong>Private invitation</strong>This page is shared only with invited businesses. Please don't forward the link without PSF's agreement.</div>
                </div>
              )}
              <div className="tm-facts">
                <h3>Mission details</h3>
                <dl>
                  <Fact icon="calendar" label="Departure">{fmt(m.departure_date)}</Fact>
                  <Fact icon="calendar" label="Return">{fmt(m.return_date)}</Fact>
                  {m.registration_deadline && <Fact icon="clock" label="Register by" urgent>{fmt(m.registration_deadline)}</Fact>}
                  {seats !== null && (
                    <Fact icon="users" label="Places">
                      {m.current_participants} of {m.max_participants} taken
                      <span className="tm-seats" aria-hidden="true"><span style={{ width: `${seats}%` }} /></span>
                    </Fact>
                  )}
                  {m.lead_organizer_name_cached && <Fact icon="user" label="Organiser">{m.lead_organizer_name_cached}</Fact>}
                  <Fact icon="info" label="Status"><span className={`tm-badge tm-badge--${m.status}`}>{m.status}</span></Fact>
                </dl>
              </div>
              <Registration m={m} slug={m.slug} token={token} />
            </aside>
          </div>
        </Container>
      </Section>
    </>
  );
}
