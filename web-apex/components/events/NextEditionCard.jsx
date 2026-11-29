import Image from "next/image";
import Link from "next/link";
import Icon from "@/components/common/Icon";
import { resolveMediaUrl } from "@/lib/media";
import "./EventCard.css";

/** Shown when a recurring event has no dated next edition yet: the month it usually happens, "dates to be confirmed". */
export default function NextEditionCard({ series, estimate, lastEvent, ctaHref = "/contact", ctaLabel = "Ask the organisers" }) {
  if (!estimate) return null;
  const cover = resolveMediaUrl(lastEvent?.cover_image_path);
  return (
    <article className="nextcard" aria-label={`Next ${series.short_name || series.name}`}>
      <div className="nextcard__media">
        {cover ? <Image src={cover} alt="" fill sizes="(max-width: 800px) 100vw, 45vw" style={{ objectFit: "cover" }} /> : <span className="nextcard__glyph"><Icon name="calendar" size={84} /></span>}
      </div>
      <div className="nextcard__body">
        <span className="nextcard__kicker">Next {series.short_name || series.name}</span>
        <h3 className="nextcard__month">{estimate.label}</h3>
        <span className="nextcard__tbc"><Icon name="clock" size={15} /> Exact dates to be confirmed</span>
        <ul className="nextcard__facts">
          {series.usual_months && <li><Icon name="calendar" size={16} /><span>Usually {series.usual_months}{series.usual_weeks ? `, about ${series.usual_weeks} week${series.usual_weeks > 1 ? "s" : ""}` : ""}</span></li>}
          {series.usual_venue && <li><Icon name="mapPin" size={16} /><span>{series.usual_venue}</span></li>}
        </ul>
        <Link href={ctaHref} className="nextcard__cta">{ctaLabel}</Link>
      </div>
    </article>
  );
}
