"use client";

import Link from "next/link";
import { fmtDate } from "@/lib/api";
import { Bars, Loading, useLoad } from "@/components/ui/kit";
import CeoShare from "@/components/people/CeoShare";

const EDU = { certificate: "Certificate", a2: "A2", a1: "A1 (Diploma)", bachelor: "Bachelor's", pg_diploma: "PG Diploma", masters: "Master's", phd: "PhD", professional: "Professional" };
const TYPE = { permanent: "Permanent", fixed_term: "Fixed term", probation: "Probation", intern: "Intern", consultant: "Consultant", volunteer: "Volunteer" };
const relabel = (rows, map) => rows.map((r) => ({ ...r, label: map[r.label] || r.label }));

function Card({ title, hint, children }) {
  return (
    <section className="ui-card">
      <div className="ui-card__head"><div><h2>{title}</h2>{hint && <p>{hint}</p>}</div></div>
      {children}
    </section>
  );
}

export default function HrInsights() {
  const st = useLoad("/api/v1/people/hr/stats");
  return (
    <div className="ui-page">
      <header className="ui-head">
        <div>
          <span className="ui-kicker">People & HR</span>
          <h1>HR insights</h1>
          <p>Live figures from staff records. Fill the gaps below and every chart gets more accurate.</p>
        </div>
        <div className="ui-head__actions"><Link className="ui-btn ui-btn--ghost" href="/dashboard/staff">Open staff list</Link></div>
      </header>
      <CeoShare />
      <Loading state={st}>
        {(d) => {
          const women = d.by_gender.find((g) => g.label === "female")?.value || 0;
          const filled = d.completeness.reduce((a, c) => a + c.filled, 0);
          const possible = d.completeness.reduce((a, c) => a + c.total, 0) || 1;
          return (
            <>
              <div className="ui-grid ui-grid--4">
                <div className="ui-stat"><span className="ui-stat__label">Active staff</span><span className="ui-stat__value">{d.total}</span><span className="ui-stat__hint">{d.by_department.length} departments</span></div>
                <div className="ui-stat"><span className="ui-stat__label">Women</span><span className="ui-stat__value">{d.total ? Math.round((100 * women) / d.total) : 0}%</span><span className="ui-stat__hint">{women} of {d.total}</span></div>
                <div className={`ui-stat ${d.contracts_ending.length ? "ui-stat--warn" : ""}`}><span className="ui-stat__label">Contracts ending in 90 days</span><span className="ui-stat__value">{d.contracts_ending.length}</span></div>
                <div className={`ui-stat ${filled / possible < 0.7 ? "ui-stat--warn" : "ui-stat--good"}`}><span className="ui-stat__label">Record completeness</span><span className="ui-stat__value">{Math.round((100 * filled) / possible)}%</span><span className="ui-stat__hint">across 10 key fields</span></div>
              </div>
              <div className="ui-grid ui-grid--2">
                <Card title="Staff by department"><Bars data={d.by_department} /></Card>
                <Card title="Missing data" hint="Share of active staff with each field filled.">
                  <div className="ui-list">
                    {d.completeness.map((c) => {
                      const p = c.total ? Math.round((100 * c.filled) / c.total) : 0;
                      return (
                        <div key={c.key} style={{ display: "grid", gridTemplateColumns: "150px 1fr 70px", gap: 10, alignItems: "center" }}>
                          <span>{c.label}</span>
                          <div className={`ui-meter ${p < 50 ? "ui-meter--bad" : p < 80 ? "ui-meter--warn" : ""}`}><span style={{ width: `${p}%` }} /></div>
                          <span className="ui-muted" style={{ textAlign: "right" }}>{c.filled}/{c.total}</span>
                        </div>
                      );
                    })}
                  </div>
                </Card>
                <Card title="Gender"><Bars data={d.by_gender} color="var(--psf-orange)" /></Card>
                <Card title="Employment type"><Bars data={relabel(d.by_employment_type, TYPE)} /></Card>
                <Card title="Highest education"><Bars data={relabel(d.by_education, EDU)} color="#1d5fa8" empty="No education records yet. Staff add them in My profile." /></Card>
                <Card title="Where people work"><Bars data={d.by_province} /></Card>
                <Card title="Time at PSF"><Bars data={d.by_tenure} color="var(--psf-deep)" /></Card>
                <Card title="Age band"><Bars data={d.by_age} color="#8b5cf6" /></Card>
                <Card title="New joiners per year" hint="From the employment timeline."><Bars data={d.joiners_by_year} /></Card>
                <Card title="Leavers in the last 12 months"><Bars data={d.leavers_last_year} color="var(--danger)" empty="Nobody left in the last 12 months." /></Card>
                <Card title="Contracts ending soon">
                  {d.contracts_ending.length ? (
                    <div className="ui-list">{d.contracts_ending.map((c) => (
                      <div key={c.user_id} style={{ display: "flex", justifyContent: "space-between" }}><Link href={`/dashboard/staff/${c.user_id}`}>{c.full_name}</Link><span className="ui-badge ui-badge--orange">{fmtDate(c.date)}</span></div>
                    ))}</div>
                  ) : <p className="ui-muted">No contract ends in the next 90 days.</p>}
                </Card>
                <Card title="Birthdays this month">
                  {d.birthdays_this_month.length ? (
                    <div className="ui-list">{d.birthdays_this_month.map((b) => (
                      <div key={b.user_id} style={{ display: "flex", justifyContent: "space-between" }}><span>{b.full_name}</span><span className="ui-badge ui-badge--green">{b.day}</span></div>
                    ))}</div>
                  ) : <p className="ui-muted">No birthdays recorded for this month.</p>}
                </Card>
              </div>
            </>
          );
        }}
      </Loading>
    </div>
  );
}
