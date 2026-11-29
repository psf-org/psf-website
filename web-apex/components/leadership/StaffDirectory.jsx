"use client";
import { useEffect, useMemo, useState } from "react";
import Eyebrow from "@/components/common/Eyebrow";
import PersonGrid from "./PersonGrid";
import { STAFF_LAYOUT } from "@/config/staff-layout";

const lower = (s) => String(s || "").toLowerCase();
const matches = (rule, p) =>
  (rule.departments && rule.departments.includes(p.department_code)) ||
  (rule.positionIncludes && rule.positionIncludes.some((w) => lower(p.position_name || p.title).includes(w)));

/** Head office: every section and department, district managers left out. Field view: regional + district managers only. */
function arrange(groups) {
  const people = groups.flatMap((g) => g.subgroups.flatMap((sg) => sg.people.map((p) => ({ ...p, _sub: sg.key, _dept: g.department }))));
  const { field, sections } = STAFF_LAYOUT;
  const regional = people.filter((p) => p._sub === field.regional.key);
  const district = people.filter((p) => p._sub === field.district.key);
  const office = people.filter((p) => p._sub !== field.district.key);

  const taken = new Set();
  const out = [];
  for (const sec of sections) {
    const inSec = office.filter((p) => !taken.has(p.user_id) && (matches(sec, p) || sec.teams.some((t) => !t.rest && matches(t, p))));
    if (!inSec.length) continue;
    const teams = [];
    for (const t of sec.teams) {
      const members = inSec.filter((p) => !taken.has(p.user_id) && (t.rest || matches(t, p)));
      members.forEach((p) => taken.add(p.user_id));
      if (members.length) teams.push({ key: t.key, title: t.title, people: members });
    }
    // the section's own people (CEO's Office) first, then its teams
    teams.sort((a, b) => (a.key === sec.key ? -1 : b.key === sec.key ? 1 : 0));
    out.push({ key: sec.key, title: sec.title, teams });
  }
  for (const g of groups) {
    const teams = g.subgroups
      .filter((sg) => sg.key !== field.district.key)
      .map((sg) => ({ key: sg.key, title: sg.label, people: sg.people.filter((p) => !taken.has(p.user_id)) }))
      .filter((t) => t.people.length);
    if (teams.length) out.push({ key: g.department, title: g.department, teams });
  }
  return { office: out, regional, district };
}

export default function StaffDirectory({ groups }) {
  const { office, regional, district } = useMemo(() => arrange(groups), [groups]);
  const [view, setView] = useState("office");
  const fieldCount = regional.length + district.length;

  useEffect(() => {
    if (typeof window !== "undefined" && window.location.hash === "#regional") setView("field");
  }, []);
  function show(v) {
    setView(v);
    if (typeof window !== "undefined") window.history.replaceState(null, "", v === "field" ? "#regional" : window.location.pathname);
  }

  return (
    <div className="sd">
      {fieldCount > 0 && (
        <div className="sd-switch" role="tablist" aria-label="Choose a view">
          <button type="button" role="tab" aria-selected={view === "office"} className={view === "office" ? "is-on" : ""} onClick={() => show("office")}>Head office</button>
          <button type="button" role="tab" aria-selected={view === "field"} className={view === "field" ? "is-on" : ""} onClick={() => show("field")}>
            {STAFF_LAYOUT.field.title}
          </button>
        </div>
      )}

      {view === "office" ? (
        office.map((sec) => (
          <section key={sec.key} className="staff-dept" aria-labelledby={`sd-${sec.key}`}>
            <h2 className="staff-dept__title" id={`sd-${sec.key}`}>{sec.title}</h2>
            {sec.teams.map((t) => (
              <div key={t.key} className="staff-sub">
                {(sec.teams.length > 1 || t.title !== sec.title) && (
                  <div style={{ textAlign: "center", marginBottom: 20 }}><Eyebrow>{t.title}</Eyebrow></div>
                )}
                <PersonGrid people={t.people} cols={3} />
              </div>
            ))}
          </section>
        ))
      ) : (
        <section className="staff-dept" aria-label={STAFF_LAYOUT.field.title}>
          <h2 className="staff-dept__title">{STAFF_LAYOUT.field.title}</h2>
          {regional.length > 0 && (
            <div className="staff-sub">
              <div style={{ textAlign: "center", marginBottom: 20 }}><Eyebrow>{STAFF_LAYOUT.field.regional.title}</Eyebrow></div>
              <PersonGrid people={regional} cols={3} />
            </div>
          )}
          {district.length > 0 && (
            <div className="staff-sub">
              <div style={{ textAlign: "center", marginBottom: 20 }}><Eyebrow>{STAFF_LAYOUT.field.district.title}</Eyebrow></div>
              <PersonGrid people={district} cols={3} />
            </div>
          )}
        </section>
      )}
    </div>
  );
}
