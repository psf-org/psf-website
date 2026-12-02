"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Loading, useLoad } from "@/components/ui/kit";
import CardSheet, { PrintModeSwitch, printCards } from "@/components/people/CardSheet";
import Icon from "@/components/ui/Icon";
import "./print.css";

function Sheet() {
  const ids = useSearchParams().get("ids") || "";
  const valid = /^\d+(,\d+)*$/.test(ids);
  const st = useLoad(valid ? `/api/v1/hr/cards/print?ids=${ids}` : null);
  const [mode, setMode] = useState("cr80");
  if (!valid) return <div className="ui-card ui-empty">No cards selected.</div>;
  return (
    <Loading state={st}>
      {(d) => (
        <>
          <div className="idc-print__bar">
            <Link href="/dashboard/hr/cards" className="ui-btn ui-btn--ghost">← Back to cards</Link>
            <PrintModeSwitch mode={mode} setMode={setMode} />
            <span className="ui-muted">{d.items.length} card{d.items.length === 1 ? "" : "s"}. In the print dialog: Margins None, Scale 100 %, Background graphics on.</span>
            <button className="ui-btn" onClick={() => printCards(d.items)}><Icon name="printer" /> Print / PDF</button>
          </div>
          <CardSheet cards={d.items} mode={mode} />
        </>
      )}
    </Loading>
  );
}

export default function PrintCards() {
  return <Suspense fallback={<div className="ui-card ui-empty">Loading…</div>}><Sheet /></Suspense>;
}
