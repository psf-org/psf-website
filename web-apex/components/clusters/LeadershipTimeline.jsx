import Image from "next/image";
import "./LeadershipTimeline.css";

const year = (d) => (d ? new Date(`${d}T12:00:00`).getFullYear() : null);
const initials = (n = "") => n.split(/\s+/).slice(0, 2).map((p) => p[0]).join("").toUpperCase();

function Face({ l, size }) {
  return l.staff_photo_path
    ? <Image src={l.staff_photo_path} alt={l.staff_name_cached} width={size} height={size} className="cl-face" />
    : <span className="cl-face cl-face--blank" style={{ width: size, height: size, fontSize: size * 0.34 }}>{initials(l.staff_name_cached)}</span>;
}

export default function ClusterLeadership({ current, history = [], accent = "#1a7a3f", years = 5 }) {
  const since = new Date();
  since.setFullYear(since.getFullYear() - years);
  const recent = [...(current ? [current] : []), ...history.filter((h) => !h.is_current)]
    .filter((l) => l.is_current || !l.term_end || new Date(l.term_end) >= since)
    .sort((a, b) => (a.term_start < b.term_start ? -1 : 1));
  if (!current && !recent.length) return null;
  return (
    <div className="cl-lead" style={{ "--accent": accent }}>
      {current && (
        <article className="cl-current">
          <Face l={current} size={132} />
          <div>
            <p className="cl-current__label">Current cluster leader</p>
            <h2>{current.staff_name_cached}</h2>
            <p className="cl-current__title">{current.title}{current.organization ? ` · ${current.organization}` : ""}</p>
            <p className="cl-current__since">Leading since {new Date(`${current.term_start}T12:00:00`).toLocaleDateString("en-GB", { month: "long", year: "numeric" })}</p>
            {current.bio_en && <p className="cl-current__bio">{current.bio_en}</p>}
          </div>
        </article>
      )}
      {recent.length > 1 && (
        <div className="cl-timeline">
          <p className="cl-timeline__label">Leadership over the last {years} years</p>
          <ol>
            {recent.map((l) => (
              <li key={l.leader_id} className={l.is_current ? "is-current" : ""}>
                <span className="cl-timeline__years">{year(l.term_start)} – {l.is_current ? "now" : year(l.term_end)}</span>
                <span className="cl-timeline__dot" />
                <Face l={l} size={44} />
                <b>{l.staff_name_cached}</b>
                <small>{l.title}{l.organization ? `, ${l.organization}` : ""}</small>
              </li>
            ))}
          </ol>
        </div>
      )}
    </div>
  );
}
