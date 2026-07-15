import Image from "next/image";
import Link from "next/link";
import Icon from "@/components/common/Icon";
import { resolveMediaUrl } from "@/lib/media";
import "./PersonCard.css";

function isUsable(p) {
  return (
    typeof p === "string" &&
    p.length > 1 &&
    (p.startsWith("/") || p.startsWith("http"))
  );
}

function initials(name) {
  if (!name) return "";
  const parts = name.trim().split(/\s+/).slice(0, 2);
  return parts.map((p) => p[0]?.toUpperCase() || "").join("");
}

export default function PersonCard({
  person,
  variant = "default",
  vacant = false,
  vacantTitle,
}) {
  if (vacant) {
    return (
      <div className="pc pc--vacant">
        <div className="pc__photo-wrap">
          <div className="pc__photo pc__photo--vacant">
            <Icon name="user" size={44} color="#cbd5e1" />
          </div>
        </div>
        <h3 className="pc__name pc__name--vacant">Vacant</h3>
        <p className="pc__position">{vacantTitle}</p>
        <span className="pc__vacant-tag">Position open</span>
      </div>
    );
  }

  const photo = resolveMediaUrl(person.photo);

  const body = (
    <div className={`pc pc--${variant}`}>
      <div className="pc__photo-wrap">
        {isUsable(photo) ? (
          <span className="pc__ring">
            <Image
              src={photo}
              alt={person.name}
              width={240}
              height={240}
              className="pc__photo"
            />
          </span>
        ) : (
          <span className="pc__ring">
            <span className="pc__photo pc__photo--blank">
              {initials(person.name)}
            </span>
          </span>
        )}
      </div>

      <h3 className="pc__name">{person.name}</h3>
      <p className="pc__position">
        {person.title || person.position}
        {person.is_acting && <span className="pc__acting">Acting</span>}
      </p>
      {person.department && <p className="pc__dept">{person.department}</p>}

      {person.bio && variant === "expanded" && (
        <p className="pc__bio">{person.bio}</p>
      )}

      {person.username && (
        <span className="pc__view">
          View profile <Icon name="arrowRight" size={13} />
        </span>
      )}
    </div>
  );

  return person.username ? (
    <Link href={`/leadership/${person.username}`} className="pc__link">
      {body}
    </Link>
  ) : (
    body
  );
}
