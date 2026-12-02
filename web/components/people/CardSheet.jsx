"use client";
// Print-ready employee cards at real size (ID-1 / CR80: 54 x 85.6 mm).
//   mode "cr80" (default): the printed page IS the card: front on page 1, back on page 2, edge to edge, no margin.
//                          For a PVC card printer, or "Save as PDF" to send to the printing house.
//   mode "a4":             ordinary A4 printer: up to 3 cards per sheet, front and back side by side with cut marks.
// Printing uses a separate copy of the sheet placed directly in <body>, so the dashboard menu, header and page padding
// can never shrink or push the card. The PDF file name is the person's name and card number (from the page title).
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { CardBack, CardFront } from "./IdCard";
import "./CardSheet.css";

const chunk = (arr, n) => arr.reduce((out, x, i) => (i % n ? out[out.length - 1].push(x) : out.push([x]), out), []);
const slug = (s) => String(s || "").normalize("NFKD").replace(/[^\w\s-]/g, "").trim().replace(/\s+/g, "-");

export function cardFileName(cards) {
  if (cards.length === 1) return `PSF-Employee-Card_${slug(cards[0].full_name)}_${slug(cards[0].card_number)}`;
  return `PSF-Employee-Cards_${new Date().toISOString().slice(0, 10)}_${cards.length}-cards`;
}

// window.print() with the file name set: browsers use the page title as the PDF name.
export function printCards(cards) {
  const before = document.title;
  document.title = cardFileName(cards);
  const restore = () => { document.title = before; window.removeEventListener("afterprint", restore); };
  window.addEventListener("afterprint", restore);
  window.print();
  setTimeout(restore, 60000);
}

export function PrintModeSwitch({ mode, setMode }) {
  return (
    <div className="idc-mode" role="group" aria-label="Printer">
      <button type="button" aria-pressed={mode === "cr80"} className={mode === "cr80" ? "is-on" : ""} onClick={() => setMode("cr80")}>
        Card size <small>Page = the card, front then back (PVC printer, PDF)</small>
      </button>
      <button type="button" aria-pressed={mode === "a4"} className={mode === "a4" ? "is-on" : ""} onClick={() => setMode("a4")}>
        A4 paper <small>3 cards per sheet, cut marks</small>
      </button>
    </div>
  );
}

function Sheet({ cards, mode }) {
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

// The copy that is printed: lives directly in <body>, invisible on screen.
function PrintRoot({ cards, mode }) {
  const [el, setEl] = useState(null);
  useEffect(() => {
    const d = document.createElement("div");
    d.className = "idc-printroot";
    document.body.appendChild(d);
    const st = document.createElement("style");
    st.setAttribute("data-idc-page", "1");
    document.head.appendChild(st);
    setEl(d);
    return () => { d.remove(); st.remove(); };
  }, []);
  useEffect(() => {
    const st = document.head.querySelector("style[data-idc-page]");
    if (st) st.textContent = mode === "cr80"
      ? "@page { size: 54mm 85.6mm; margin: 0; }"
      : "@page { size: A4 portrait; margin: 0; }";
  }, [mode, el]);
  return el ? createPortal(<Sheet cards={cards} mode={mode} />, el) : null;
}

export default function CardSheet({ cards, mode = "cr80" }) {
  return (
    <>
      <Sheet cards={cards} mode={mode} />
      <PrintRoot cards={cards} mode={mode} />
    </>
  );
}
