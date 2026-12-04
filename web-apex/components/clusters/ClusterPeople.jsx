// Step 16 (GUIDE-026): who leads the cluster. The head and chairperson come live from the staff accounts; the last 3
// former heads (with how long they led) come from the cluster's history. Plus the cluster's own website / more info.
import Image from "next/image";
import Link from "next/link";
import Icon from "@/components/common/Icon";
import "./ClusterPeople.css";

const initials = (n = "") => n.split(/\s+/).slice(0, 2).map((p) => p[0] || "").join("").toUpperCase();
const yr = (d) => (d ? new Date(`${d}T12:00:00`).getFullYear() : "");
const month = (d) => new Date(`${d}T12:00:00`).toLocaleDateString("en-GB", { month: "long", year: "numeric" });

function Face({ p, size }) {
  return p.photo
    ? <Image src={p.photo} alt={p.name} width={size} height={size} className="cp-face" />
    : <span className="cp-face cp-face--blank" style={{ width: size, height: size, fontSize: size * 0.34 }}>{initials(p.name)}</span>;
}

export default function ClusterPeople({ extras, clusterName, accent = "#1a7a3f" }) {
  const { head, chair, past = [] } = extras || {};
  if (!head && !chair && !past.length) return null;
  return (
    <div className="cp" style={{ "--accent": accent }}>
      <div className="cp__now">
        {head && (
          <article className="cp-card cp-card--head">
            <Face p={head} size={96} />
            <div>
              <span className="cp-card__label">Head of cluster</span>
              <h3>{head.username ? <Link href={`/leadership/${head.username}`}>{head.name}</Link> : head.name}</h3>
              <p className="cp-card__title">{head.title}</p>
              {head.since && <p className="cp-card__since">Since {month(head.since)} · {head.duration}</p>}
            </div>
          </article>
        )}
        {chair && (
          <article className="cp-card">
            <Face p={chair} size={72} />
            <div>
              <span className="cp-card__label">Chairperson</span>
              <h3>{chair.name}</h3>
              <p className="cp-card__title">{chair.title}</p>
            </div>
          </article>
        )}
      </div>
      {past.length > 0 && (
        <div className="cp__past">
          <p className="cp__past-label">Former heads of the {clusterName}</p>
          <ol>
            {past.map((p, i) => (
              <li key={`${p.name}-${i}`}>
                <span className="cp__years">{yr(p.term_start)} – {yr(p.term_end)}</span>
                <span className="cp__dot" />
                <Face p={p} size={40} />
                <span className="cp__who"><b>{p.name}</b><small>{p.title}{p.organization ? `, ${p.organization}` : ""} · {p.duration}</small></span>
              </li>
            ))}
          </ol>
        </div>
      )}
    </div>
  );
}

export function ClusterLinks({ extras, clusterName }) {
  const { website_url: site, show_more_info: more, more_info_url: moreUrl, more_info_label: moreLabel } = extras || {};
  if (!site && !(more && moreUrl)) return null;
  return (
    <div className="cp-links">
      <div>
        <h3>Visit the {clusterName}</h3>
        <p>Programmes, member associations, events and opportunities: see what is happening in the cluster.</p>
      </div>
      <div className="cp-links__btns">
        {site && <a className="cp-btn cp-btn--main" href={site} target="_blank" rel="noopener noreferrer">Cluster website <Icon name="arrowRight" size={14} /></a>}
        {more && moreUrl && <a className="cp-btn" href={moreUrl} target="_blank" rel="noopener noreferrer">{moreLabel || "More information"}</a>}
      </div>
    </div>
  );
}
