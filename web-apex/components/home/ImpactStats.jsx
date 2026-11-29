"use client";

import { useEffect, useRef, useState } from "react";
import Section from "@/components/common/Section";
import "./ImpactStats.css";

function useCountUp(target, durationMs = 1400, start = false) {
  const [value, setValue] = useState(0);
  useEffect(() => {
    if (!start || !target) return;
    const startTs = performance.now();
    let frame;
    const tick = (now) => {
      const t = Math.min((now - startTs) / durationMs, 1);
      const eased = 1 - Math.pow(1 - t, 3);
      setValue(Math.round(target * eased));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, durationMs, start]);
  return value;
}

function StatTile({ value, label, suffix = "+", inView, isStatic }) {
  const animated = useCountUp(value, 1500, inView && !isStatic);
  const display = isStatic ? value : animated;
  return (
    <div className="stat-tile">
      <div className="stat-tile__num tabular">
        {display.toLocaleString()}
        {suffix}
      </div>
      <div className="stat-tile__label">{label}</div>
    </div>
  );
}

export default function ImpactStats({ stats }) {
  const ref = useRef(null);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    if (!ref.current) return;
    const obs = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setInView(true);
          obs.disconnect();
        }
      },
      { threshold: 0.4 },
    );
    obs.observe(ref.current);
    return () => obs.disconnect();
  }, []);

  const DEFAULTS = { member_count: 3500, member_count_is_static: true, cluster_count: 5, association_count: 91, years_active: 27 };
  const s = { ...DEFAULTS, ...Object.fromEntries(Object.entries(stats || {}).filter(([, v]) => v !== null && v !== undefined && v !== 0)) };

  return (
    <Section padding="default">
      <div ref={ref} className="impact-stats">
        <StatTile
          value={s.member_count}
          label="MEMBER ORGANIZATIONS"
          inView={inView}
          isStatic={s.member_count_is_static}
        />
        <StatTile
          value={s.cluster_count}
          label="SECTORAL CLUSTERS"
          inView={inView}
          suffix=""
        />
        <StatTile
          value={s.association_count}
          label="MEMBER ASSOCIATIONS"
          inView={inView}
        />
        <StatTile
          value={s.years_active}
          label="YEARS OF IMPACT"
          inView={inView}
        />
      </div>
    </Section>
  );
}
