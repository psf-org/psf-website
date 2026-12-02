"use client";
// The employee's own PSF employee card: same design HR prints (Dashboard > People > Employment cards),
// shown on the phone at entrances and protocol desks. The QR opens psf.org.rw/verify/… which anyone can check.
import { useRef, useState } from "react";
import { fmtDate } from "@/lib/api";
import { Alert, Loading, useLoad } from "@/components/ui/kit";
import Icon from "@/components/ui/Icon";
import { CardBack, CardFront } from "@/components/people/IdCard";
import CardSheet, { PrintModeSwitch, printCards } from "@/components/people/CardSheet";
import "../../hr/cards/print/print.css";
import "./id-card.css";

export default function MyEmployeeCard() {
  const st = useLoad("/api/v1/me/employment-card");
  const [side, setSide] = useState("front");
  const [printMode, setPrintMode] = useState("cr80");
  const stage = useRef(null);

  function present() {
    const el = stage.current;
    if (el?.requestFullscreen) el.requestFullscreen().catch(() => {});
  }

  return (
    <div className="psf-page">
      <div className="psf-page__header">
        <h1 className="psf-page__title">My employee card</h1>
        <p className="psf-page__lead">Show it at entrances, meetings and protocol desks. Anyone can scan the QR code to confirm it is valid.</p>
      </div>
      <Loading state={st}>
        {(d) => {
          const c = d.card;
          if (!c) {
            return (
              <div className="myid__empty">
                <Icon name="card" size={34} />
                <h2>No employee card yet</h2>
                <p>HR issues employee cards. Once yours is issued it appears here, ready to show on your phone, and HR prints the plastic card.</p>
                <p className="psf-page__note">Make sure your profile photo is a clear, recent face picture: it is printed on the card.</p>
              </div>
            );
          }
          return (
            <>
              {c.expired && <Alert>This card expired on {fmtDate(c.expires_on)}. Ask HR for a new one.</Alert>}
              <div className="myid__tools" role="group" aria-label="Card side">
                <button type="button" className={side === "front" ? "is-on" : ""} aria-pressed={side === "front"} onClick={() => setSide("front")}>Front</button>
                <button type="button" className={side === "back" ? "is-on" : ""} aria-pressed={side === "back"} onClick={() => setSide("back")}>Back</button>
                <button type="button" onClick={present}><Icon name="external" size={15} /> Full screen</button>
                <button type="button" onClick={() => printCards([c])}><Icon name="printer" size={15} /> Print / PDF</button>
              </div>
              <div className="myid__stage" ref={stage} onClick={() => setSide((s) => (s === "front" ? "back" : "front"))} title="Tap to turn the card">
                <div className={`myid__card myid__card--${side}`}>
                  {side === "front" ? <CardFront c={c} layout={c.layout} /> : <CardBack c={c} layout={c.layout} />}
                </div>

              </div>
              <dl className="myid__facts">
                <div><dt>Card number</dt><dd>{c.card_number}</dd></div>
                <div><dt>Issued</dt><dd>{fmtDate(c.issued_on)}</dd></div>
                <div><dt>Valid until</dt><dd>{fmtDate(c.expires_on)}</dd></div>
                <div><dt>Check it online</dt><dd><a href={c.verify_url} target="_blank" rel="noopener noreferrer">{c.verify_url.replace(/^https?:\/\//, "")}</a></dd></div>
              </dl>
              <section className="myid__print">
                <h2>Print it</h2>
                <PrintModeSwitch mode={printMode} setMode={setPrintMode} />
                <div className="myid__sheet"><CardSheet cards={[c]} mode={printMode} /></div>
              </section>
              <p className="psf-page__note">Lost your card or something is wrong on it? Tell HR: they revoke it (the QR then shows “not valid”) and issue a new one.</p>
            </>
          );
        }}
      </Loading>
    </div>
  );
}
