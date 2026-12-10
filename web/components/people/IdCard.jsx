"use client";

import { fmtDate } from "@/lib/api";
import { Photo, Qr } from "@/components/ui/kit";
import "./IdCard.css";

const RADIUS = { rounded: "3mm", circle: "50%", square: "0.6mm" };
// Leadership cards (CEO, Deputy CEO, Board, C-level: hierarchy level 1-2 or a Board position) get a black frame and a
// gold line, so they are recognised at a glance; every other card keeps the green design.
export const isLeader = (c) => (c?.level ?? 9) <= 2 || String(c?.position_code || "").startsWith("BD");

export function CardFront({ c, layout: l }) {
  return (
    <div className={`idc idc--front${isLeader(c) ? " idc--leader" : ""}`} style={{ "--accent": l.accent, "--band": l.band, "--hl": l.highlight }}>
      <div className="idc__top">
        <img loading="lazy" decoding="async" src="/logo/logo-icon.png" alt="" className="idc__logo" />
        <div className="idc__org"><b>Private Sector Federation</b><span>Rwanda</span></div>
      </div>
      <div className="idc__stripe" />
      <div className="idc__photo" style={{ width: `${l.photo_size * 0.62}mm`, height: `${l.photo_size * 0.62 * (l.photo_shape === "circle" ? 1 : 1.2)}mm`, borderRadius: RADIUS[l.photo_shape] }}>
        <Photo src={c.photo} name={c.full_name} />
      </div>
      <div className="idc__who">
        <div className="idc__name">{c.full_name}</div>
        <div className="idc__pos">{c.position || "Staff"}</div>
        {l.show_department && c.department && <div className="idc__dept">{c.department}</div>}
      </div>
      <div className="idc__bottom">
        <div className="idc__meta">
          {l.show_staff_code && <div><span>Staff ID</span><b>{c.staff_code}</b></div>}
          <div><span>Valid until</span><b>{fmtDate(c.expires_on, { month: "short", year: "numeric" })}</b></div>
        </div>
        {l.show_qr && c.verify_url && <div className="idc__qr"><Qr value={c.verify_url} size={58} color={l.band} label="Scan to verify" /></div>}
      </div>
    </div>
  );
}

export function CardBack({ c, layout: l }) {
  const verify = c.verify_url ? c.verify_url.replace(/^https?:\/\//, "") : "";
  const [host, code] = verify.split("/verify/");
  return (
    <div className={`idc idc--back${isLeader(c) ? " idc--leader" : ""}`} style={{ "--accent": l.accent, "--band": l.band, "--hl": l.highlight }}>
      <div className="idc__band-sm" />
      <div className="idc__back-body">
        <div className="idc__back-title">{l.back_title || "Employee identification"}</div>
        <dl className="idc__facts">
          <div><dt>Card no.</dt><dd>{c.card_number}</dd></div>
          <div><dt>Issued</dt><dd>{fmtDate(c.issued_on)}</dd></div>
          <div><dt>Expires</dt><dd>{fmtDate(c.expires_on)}</dd></div>
          {l.show_blood_type && c.blood_type && <div><dt>Blood type</dt><dd>{c.blood_type}</dd></div>}
          {l.show_emergency && c.emergency_contact_phone && (
            <div className="idc__facts-wide"><dt>In emergency</dt><dd>{c.emergency_contact_name ? <>{c.emergency_contact_name}<br /></> : null}{c.emergency_contact_phone}</dd></div>
          )}
        </dl>
        {l.back_note && <p className="idc__note">{l.back_note}</p>}
        <div className="idc__sign">
          <span className="idc__sign-ink">{l.signature_path ? <img loading="lazy" decoding="async" src={l.signature_path} alt="" /> : null}</span>
          <small>{l.signatory_name ? <><b>{l.signatory_name}</b>{l.signatory_title ? `, ${l.signatory_title}` : ""}</> : "Authorised signature"}</small>
        </div>
        {verify && (
          <div className="idc__verify">
            <span>Check this card at</span>
            <b>{host}/verify</b>
            {code && <code>{code}</code>}
          </div>
        )}
      </div>
      <div className="idc__band-sm idc__band-sm--bottom" />
    </div>
  );
}
