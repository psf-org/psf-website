"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth/context";
import StatsCard from "@/components/dashboard/StatsCard";

export default function DashboardPage() {
  const { user, accessToken } = useAuth();
  const [stats, setStats] = useState(null);
  const [statsErr, setStatsErr] = useState(null);

  useEffect(() => {
    if (!accessToken) return;
    let cancelled = false;
    (async () => {
      try {
        const r = await fetch("/api/v1/dashboard/stats", {
          headers: { Authorization: `Bearer ${accessToken}` },
          credentials: "include",
        });
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        const data = await r.json();
        if (!cancelled) setStats(data);
      } catch (e) {
        if (!cancelled) setStatsErr(e.message);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [accessToken]);

  if (!user) return null;

  return (
    <div className="psf-page">
      <div className="psf-page__header">
        <h1 className="psf-page__title">Welcome, {user.firstname}</h1>
        <p className="psf-page__lead">
          Position {user.position_code || "—"} · Role {user.role_code} ·
          Department {user.department_code || "—"}
        </p>
      </div>

      <section className="psf-page__section">
        <div className="psf-stats-grid">
          <StatsCard
            label="Active staff"
            value={stats?.active_staff}
            accent="green"
          />
          <StatsCard
            label="Departments"
            value={stats?.departments}
            accent="orange"
          />
          <StatsCard label="Roles" value={stats?.roles} accent="green" />
          <StatsCard
            label="Positions"
            value={stats?.positions}
            accent="orange"
          />
          <StatsCard
            label="My privileges"
            value={user.privileges?.length ?? 0}
            accent="green"
            hint={`role ${user.role_code}`}
          />
        </div>
        {statsErr && (
          <p className="psf-page__note psf-page__note--warn">
            Could not load live stats: {statsErr}
          </p>
        )}
      </section>

      <section className="psf-page__section">
        <h2 className="psf-page__subtitle">Your privileges</h2>
        <div className="psf-pill-list">
          {(user.privileges || []).map((p) => (
            <span key={p} className="psf-pill">
              {p}
            </span>
          ))}
          {(user.privileges || []).length === 0 && (
            <p className="psf-page__note">
              No privileges assigned for role {user.role_code}.
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
