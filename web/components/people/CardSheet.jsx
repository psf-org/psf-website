"use client";
// Print-ready employee cards at real size (ID-1 / CR80: 54 x 85.6 mm).
//   mode "cr80": for a PVC card printer (Evolis, Zebra, Fargo …): page size = the card, front on page 1, back on page 2.
//   mode "a4":   ordinary A4 printer: up to 3 cards per sheet, front and back side by side with cut marks; cut, fold
//                on the dotted line and laminate (or glue on a blank PVC card).
// In the print dialog: Scale 100 % ("Actual size"), Margins "None" or "Default", Background graphics ON.
import { CardBack, CardFront } from "./IdCard";
import "./CardSheet.css";

const chunk = (arr, n) => arr.reduce((out, x, i) => (i % n ? out[out.length - 1].push(x) : out.push([x]), out), []);

export function PrintModeSwitch({ mode, setMode }) {
  return (
    <div className="idc-mode" role="group" aria-label="Printer">
      <button type="button" aria-pressed={mode === "a4"} className={mode === "a4" ? "is-on" : ""} onClick={() => setMode("a4")}>
        A4 printer <small>3 cards per sheet, cut marks</small>
      </button>
      <button type="button" aria-pressed={mode === "cr80"} className={mode === "cr80" ? "is-on" : ""} onClick={() => setMode("cr80")}>
        Card printer <small>PVC card, front then back</small>
      </button>
    </div>
  );
}

export default function CardSheet({ cards, mode = "a4" }) {
  if (mode === "cr80") {
    return (
      <div className="idc-sheet idc-sheet--cr80">
        {cards.map((c) => (
          <div key={c.card_id || c.card_number} className="idc-sheet__card">
            <CardFront c={c} layout={c.layout} />
            <CardBack c={c} layout={c.layout} />
          </div>
        ))}
      </div>
    );
  }
  return (
    <div className="idc-sheet idc-sheet--a4">
      {chunk(cards, 3).map((page, i) => (
        <section key={i} className="idc-a4">
          {page.map((c) => (
            <div key={c.card_id || c.card_number} className="idc-a4__pair">
              <span className="idc-a4__mark idc-a4__mark--tl" /><span className="idc-a4__mark idc-a4__mark--tr" />
              <span className="idc-a4__mark idc-a4__mark--bl" /><span className="idc-a4__mark idc-a4__mark--br" />
              <CardFront c={c} layout={c.layout} />
              <span className="idc-a4__fold" aria-hidden="true" />
              <CardBack c={c} layout={c.layout} />
              <span className="idc-a4__who">{c.full_name} · {c.card_number}</span>
            </div>
          ))}
          <p className="idc-a4__help">Print at 100 % (actual size) with background graphics on. Cut on the corner marks, fold on the dotted line, laminate.</p>
        </section>
      ))}
    </div>
  );
}
