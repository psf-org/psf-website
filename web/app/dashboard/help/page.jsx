"use client";
// GUIDE-026U: Staff guide that follows the menu of the person reading it: first steps, then one card per menu item
// they have (what it is + main steps + Open), grouped like the menu, with search. The public /guide keeps the basics.
import Link from "next/link";
import { useMemo, useState } from "react";
import { useMenu } from "@/lib/dashboard/menu";
import { useAuth } from "@/lib/auth/context";
import { FAQ, GUIDE, START } from "./guide-data";
import "./help.css";

export default function HelpPage() {
  const { groups, loading } = useMenu();
  const { user } = useAuth();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(null);

  const sections = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return groups.map((g) => ({
      ...g,
      items: g.items.filter((i) => GUIDE[i.key]).filter((i) => {
        if (!needle) return true;
        const e = GUIDE[i.key];
        return [i.label, e.what, ...e.steps].join(" ").toLowerCase().includes(needle);
      }),
    })).filter((g) => g.items.length);
  }, [groups, q]);
  const count = sections.reduce((n, g) => n + g.items.length, 0);

  return (
    <div className="hg">
      <header className="hg__head">
        <div>
          <span className="hg__kicker">Staff guide</span>
          <h1>{user?.firstname ? `${user.firstname}, here is what you can do` : "What you can do here"}</h1>
          <p>Only the menus you have are explained. Each card: what it is, the main steps, and a button to open it.</p>
        </div>
        <input className="hg__search" type="search" placeholder="Search: photo, report, SMS…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search the guide" />
      </header>

      {!q && (
        <section className="hg__start" aria-label="First steps">
          {START.map((s, i) => (
            <div key={s.t} className="hg__step"><span>{i + 1}</span><div><b>{s.t}</b><p>{s.d}</p></div></div>
          ))}
        </section>
      )}

      {loading && <p className="hg__muted">Loading your menu…</p>}
      {!loading && q && count === 0 && <p className="hg__muted">Nothing found for &ldquo;{q}&rdquo;.</p>}

      {sections.map((g) => (
        <section key={g.key} className="hg__group">
          <h2>{g.label}</h2>
          <div className="hg__grid">
            {g.items.map((i) => {
              const e = GUIDE[i.key];
              const isOpen = open === i.key || !!q;
              return (
                <article key={i.key} className={`hg__card${isOpen ? " is-open" : ""}`}>
                  <button type="button" className="hg__card-head" aria-expanded={isOpen} onClick={() => setOpen(open === i.key ? null : i.key)}>
                    <b>{i.label}</b><span>{e.what}</span>
                  </button>
                  {isOpen && (
                    <div className="hg__card-body">
                      <ol>{e.steps.map((s) => <li key={s}>{s}</li>)}</ol>
                      {i.href !== "/dashboard/help" && <Link className="hg__open" href={i.href}>Open {i.label} →</Link>}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </section>
      ))}

      {!q && (
        <section className="hg__faq">
          <h2>Questions</h2>
          {FAQ.map(([qq, a]) => <details key={qq}><summary>{qq}</summary><p>{a}</p></details>)}
        </section>
      )}
      <p className="hg__foot">Still stuck? PSF IT office · toll-free 2233 · <a href="mailto:secretariat@psf.org.rw">secretariat@psf.org.rw</a></p>
    </div>
  );
}
