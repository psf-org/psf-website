import Icon from "@/components/common/Icon";
import L from "@/components/common/L";
import { SERVICES } from "@/config/services-content";
import { SERVICES_FR } from "@/config/services-content-fr";
import "./ApplyOnline.css";

// GUIDE-031 → GUIDE-031-Fix2: the "Apply online" cards (Quitus Fiscal, PET) from the Recommendations service, also
// shown on /membership. Each link opens the official form in a new tab. EN / FR.
export default function ApplyOnline({ service = "recommendation", id = "apply-online", title, more = false }) {
  const s = SERVICES[service];
  const fr = SERVICES_FR[service]?.applyOnline || [];
  const items = s?.applyOnline || [];
  if (!items.length) return null;
  return (
    <div className="svc-apply" id={id}>
      <div className="svc-apply__head">
        <h2>{title || <L en="Apply online" fr="Faire la demande en ligne" />}</h2>
        <p><L en="Start your request now. Each link opens the official form in a new tab." fr="Commencez votre demande maintenant. Chaque lien ouvre le formulaire officiel dans un nouvel onglet." /></p>
      </div>
      <div className="svc-apply__grid">
        {items.map((a, n) => (
          <a key={a.href} href={a.href} target="_blank" rel="noopener noreferrer" className="svc-apply__card" style={{ "--acc": s.accent || "#059669" }}>
            <span className="svc-apply__icon"><Icon name={a.icon || "file"} size={22} /></span>
            <span className="svc-apply__body">
              <b><L en={a.title} fr={fr[n]?.title} /></b>
              <span><L en={a.text} fr={fr[n]?.text} /></span>
              <em><L en={a.cta} fr={fr[n]?.cta} /> <Icon name="arrowUpRight" size={14} /></em>
            </span>
          </a>
        ))}
      </div>
      {more && <a className="svc-apply__more" href={`/services/${service}`}><L en="All PSF recommendations →" fr="Toutes les recommandations de la PSF →" /></a>}
    </div>
  );
}
