import Link from "next/link";
import Image from "next/image";
import Icon from "@/components/common/Icon";
import { resolveMediaUrl } from "@/lib/media";

function isUsable(p) {
  return (
    typeof p === "string" &&
    p.length > 1 &&
    (p.startsWith("/") || p.startsWith("http"))
  );
}

function initials(name) {
  if (!name) return "?";
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || "")
    .join("");
}

export default function ProfileCard({ profile }) {
  const logo = resolveMediaUrl(profile.logo_path);

  return (
    <Link href={`/connect/${profile.slug}`} className="ct-card">
      <div className="ct-card__top">
        <span className="ct-card__logo">
          {isUsable(logo) ? (
            <Image
              src={logo}
              alt={profile.display_name}
              width={56}
              height={56}
            />
          ) : (
            <span className="ct-card__initials">
              {initials(profile.display_name)}
            </span>
          )}
        </span>
        <div className="ct-card__id">
          <h3 className="ct-card__name">{profile.display_name}</h3>
          <span className="ct-card__loc">
            <Icon name="mapPin" size={12} />
            {profile.city ? `${profile.city}, ` : ""}
            {profile.country}
          </span>
        </div>
      </div>

      {profile.tagline && <p className="ct-card__tagline">{profile.tagline}</p>}
      {profile.offers_en && (
        <p className="ct-card__offers">
          <strong>Offers:</strong> {profile.offers_en}
        </p>
      )}

      <div className="ct-card__foot">
        {profile.is_psf_member && (
          <span className="ct-tag ct-tag--member">PSF member</span>
        )}
        {profile.is_exhibitor && (
          <span className="ct-tag ct-tag--expo">Exhibitor</span>
        )}
        {!profile.open_to_requests && (
          <span className="ct-tag ct-tag--closed">Not taking requests</span>
        )}
        <span className="ct-card__cta">
          View <Icon name="arrowRight" size={13} />
        </span>
      </div>
    </Link>
  );
}
