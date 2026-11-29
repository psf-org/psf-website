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
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || "")
    .join("");
}
function excerpt(text, max = 120) {
  if (!text) return "";
  const clean = String(text).replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  return clean.slice(0, max).replace(/\s+\S*$/, "") + "…";
}

export default function PersonCard({
  person,
  variant = "default",
  vacant = false,
  vacantTitle,
}) {
  if (vacant) {
    return (
      <div className="pc pc--reserved">
        <div className="pc__photo-wrap">
          <span className="pc__ring pc__ring--reserved">
            <span className="pc__photo pc__photo--reserved">
              <Icon name="user" size={40} color="#94a3b8" />
            </span>
          </span>
        </div>
        <h3 className="pc__name pc__name--reserved">{vacantTitle}</h3>
        <p className="pc__reserved-note">Appointment in progress</p>
      </div>
    );
  }

  const photo = resolveMediaUrl(person.photo);
  const title =
    person.title_override ||
    person.title ||
    person.position ||
    person.position_name;

  const inner = (
    <div className={`pc pc--${variant}`}>
      <div className="pc__photo-wrap">
        <span className="pc__ring">
          {isUsable(photo) ? (
            <Image
              src={photo}
              alt={person.name}
              width={280}
              height={280}
              className="pc__photo"
            />
          ) : (
            <span className="pc__photo pc__photo--blank">
              {initials(person.name)}
            </span>
          )}
        </span>
      </div>

      <h3 className="pc__name">{person.name}</h3>
      <p className="pc__position">
        {title}
        {person.is_acting && !/\b(acting|ag\.)/i.test(person.title || "") && <span className="pc__acting">Acting</span>}
      </p>
      {person.department && <p className="pc__dept">{person.department}</p>}

      {person.bio && <p className="pc__excerpt">{excerpt(person.bio)}</p>}

      {person.username && (
        <span className="pc__view">
          View profile <span className="pc__view-dots">…</span>
          <Icon name="arrowRight" size={13} />
        </span>
      )}
    </div>
  );

  if (person.username) {
    return (
      <Link href={`/leadership/${person.username}`} className="pc__link">
        {inner}
      </Link>
    );
  }
  return inner;
}
