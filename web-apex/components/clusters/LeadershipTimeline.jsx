import Image from "next/image";
import Icon from "@/components/common/Icon";
import "./LeadershipTimeline.css";

function formatTerm(start, end) {
  const s = new Date(start).getFullYear();
  const e = end ? new Date(end).getFullYear() : "Present";
  return `${s} — ${e}`;
}

export default function LeadershipTimeline({
  leaders = [],
  accentColor = "#10b981",
}) {
  if (leaders.length === 0) return null;

  return (
    <ol className="lt" style={{ "--accent": accentColor }}>
      {leaders.map((l) => (
        <li key={l.leader_id} className="lt__item">
          <div className="lt__dot" />
          <div className="lt__card">
            {l.staff_photo_path ? (
              <Image
                src={l.staff_photo_path}
                alt={l.staff_name_cached}
                width={64}
                height={64}
                className="lt__photo"
              />
            ) : (
              <div className="lt__photo lt__photo--blank">
                <Icon name="user" size={32} color="#94a3b8" />
              </div>
            )}
            <div className="lt__body">
              <div className="lt__term">
                {formatTerm(l.term_start, l.term_end)}
              </div>
              <h4 className="lt__name">{l.staff_name_cached}</h4>
              <div className="lt__title">{l.title}</div>
              {l.bio_en && <p className="lt__bio">{l.bio_en}</p>}
            </div>
          </div>
        </li>
      ))}
    </ol>
  );
}
