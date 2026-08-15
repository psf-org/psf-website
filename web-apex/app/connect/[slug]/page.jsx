import { notFound } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { api } from "@/lib/api";
import Section from "@/components/common/Section";
import Container from "@/components/common/Container";
import Icon from "@/components/common/Icon";
import { resolveMediaUrl } from "@/lib/media";
import RequestMeetingForm from "./RequestMeetingForm";
import "../Connect.css";

export async function generateMetadata({ params }) {
  const { slug } = await params;
  try {
    const p = await api.connectProfile(slug);
    return {
      title: `${p.display_name} — Business Connect`,
      description: p.tagline || p.about_en?.slice(0, 150) || undefined,
    };
  } catch {
    return { title: "Business profile" };
  }
}

function isUsable(p) {
  return (
    typeof p === "string" &&
    p.length > 1 &&
    (p.startsWith("/") || p.startsWith("http"))
  );
}

const SOCIAL_ICONS = {
  linkedin: "linkedin",
  twitter: "twitter",
  instagram: "instagram",
  facebook: "facebook",
  youtube: "youtube",
};

export default async function ConnectProfilePage({ params }) {
  const { slug } = await params;

  let p;
  try {
    p = await api.connectProfile(slug);
  } catch (e) {
    if (e?.status === 404) notFound();
    throw e;
  }

  const logo = resolveMediaUrl(p.logo_path);
  const socials = Object.entries(p.socials || {}).filter(([, v]) => v);
  const mapUrl =
    p.latitude && p.longitude
      ? `https://www.openstreetmap.org/?mlat=${p.latitude}&mlon=${p.longitude}#map=15/${p.latitude}/${p.longitude}`
      : null;

  return (
    <Section padding="default">
      <Container>
        <Link href="/connect/browse" className="ct-back">
          <Icon name="arrowLeft" size={15} /> Back to businesses
        </Link>

        <div className="ct-profile">
          <div className="ct-profile__main">
            <header className="ct-profile__head">
              <span className="ct-profile__logo">
                {isUsable(logo) ? (
                  <Image
                    src={logo}
                    alt={p.display_name}
                    width={92}
                    height={92}
                  />
                ) : (
                  <span className="ct-profile__initials">
                    {p.display_name.slice(0, 2).toUpperCase()}
                  </span>
                )}
              </span>
              <div>
                <h1 className="ct-profile__name">{p.display_name}</h1>
                {p.tagline && (
                  <p className="ct-profile__tagline">{p.tagline}</p>
                )}
                <div className="ct-profile__meta">
                  <span>
                    <Icon name="mapPin" size={13} />
                    {p.city ? `${p.city}, ` : ""}
                    {p.country}
                  </span>
                  {p.year_founded && <span>Founded {p.year_founded}</span>}
                  {p.employee_band && <span>{p.employee_band} staff</span>}
                </div>
                <div className="ct-profile__tags">
                  {p.is_psf_member && (
                    <span className="ct-tag ct-tag--member">PSF member</span>
                  )}
                  {p.is_exhibitor && (
                    <span className="ct-tag ct-tag--expo">
                      Exhibitor{p.stand_no ? ` · Stand ${p.stand_no}` : ""}
                    </span>
                  )}
                </div>
              </div>
            </header>

            {p.about_en && (
              <div className="ct-block">
                <h2 className="ct-block__title">About</h2>
                <p className="ct-block__body">{p.about_en}</p>
              </div>
            )}

            <div className="ct-twocol">
              {p.offers_en && (
                <div className="ct-block">
                  <h2 className="ct-block__title">What they offer</h2>
                  <p className="ct-block__body">{p.offers_en}</p>
                </div>
              )}
              {p.seeks_en && (
                <div className="ct-block">
                  <h2 className="ct-block__title">What they're looking for</h2>
                  <p className="ct-block__body">{p.seeks_en}</p>
                </div>
              )}
            </div>

            {(p.photos || []).length > 0 && (
              <div className="ct-block">
                <h2 className="ct-block__title">Gallery</h2>
                <div className="ct-photos">
                  {p.photos.map((ph) => {
                    const src = resolveMediaUrl(ph.image_path);
                    return isUsable(src) ? (
                      <figure key={ph.photo_id} className="ct-photo">
                        <Image
                          src={src}
                          alt={ph.caption || p.display_name}
                          fill
                          sizes="(max-width:640px) 50vw, 25vw"
                          style={{ objectFit: "cover" }}
                        />
                      </figure>
                    ) : null;
                  })}
                </div>
              </div>
            )}
          </div>

          <aside className="ct-profile__aside">
            <div className="ct-panel">
              <h2 className="ct-panel__title">Get in touch</h2>

              {p.website && (
                <a
                  href={
                    p.website.startsWith("http")
                      ? p.website
                      : `https://${p.website}`
                  }
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ct-link"
                >
                  <Icon name="globe" size={16} /> Website
                </a>
              )}

              {mapUrl && (
                <a
                  href={mapUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ct-link"
                >
                  <Icon name="mapPin" size={16} /> View on map
                </a>
              )}

              {p.address_line && <p className="ct-address">{p.address_line}</p>}

              {socials.length > 0 && (
                <div className="ct-socials">
                  {socials.map(([k, v]) => (
                    <a
                      key={k}
                      href={v.startsWith("http") ? v : `https://${v}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="ct-social"
                      aria-label={k}
                    >
                      <Icon name={SOCIAL_ICONS[k] || "globe"} size={17} />
                    </a>
                  ))}
                </div>
              )}

              <p className="ct-note">
                Contact details are shared once a meeting is confirmed — that
                keeps everyone's information safe.
              </p>
            </div>

            {p.open_to_requests ? (
              <RequestMeetingForm
                targetSlug={p.slug}
                targetName={p.display_name}
              />
            ) : (
              <div className="ct-panel ct-panel--muted">
                <h2 className="ct-panel__title">Not taking requests</h2>
                <p className="ct-note">
                  {p.display_name} isn't accepting meeting requests right now.
                  Browse other businesses in this sector.
                </p>
              </div>
            )}
          </aside>
        </div>
      </Container>
    </Section>
  );
}
