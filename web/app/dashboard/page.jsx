"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/lib/auth/context";
import StatsCard from "@/components/dashboard/StatsCard";

// Quick actions, each gated by a privilege the user must hold.
const QUICK_ACTIONS = [
  {
    label: "New article",
    href: "/dashboard/content/articles/new",
    priv: "post_create",
  },
  {
    label: "New banner",
    href: "/dashboard/content/banners/new",
    priv: "post_create",
  },
  {
    label: "New event",
    href: "/dashboard/content/events/new",
    priv: "post_create",
  },
  {
    label: "New gallery",
    href: "/dashboard/content/galleries/new",
    priv: "post_create",
  },
  { label: "Add staff", href: "/dashboard/staff/new", priv: "user_create" },
  { label: "Send SMS", href: "/dashboard/sms", priv: "sms_send" },
];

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

  const privs = user.privileges || [];
  const actions = QUICK_ACTIONS.filter((a) => privs.includes(a.priv));

  const hour = new Date().getHours();
  const greeting =
    hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";

  return (
    <div className="psf-page">
      <div className="psf-page__header">
        <h1 className="psf-page__title">
          {greeting}, {user.firstname}
        </h1>
        <p className="psf-page__lead">
          {user.role_code} · {user.department_code || "—"} · {privs.length}{" "}
          privilege{privs.length === 1 ? "" : "s"}
        </p>
      </div>

      {/* Quick actions — only what this user can do */}
      {actions.length > 0 && (
        <section className="psf-page__section">
          <div
            style={{
              display: "flex",
              gap: "var(--fabric-space-3)",
              flexWrap: "wrap",
            }}
          >
            {actions.map((a) => (
              <Link
                key={a.href}
                href={a.href}
                className="fabric-button fabric-button--primary"
              >
                + {a.label}
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Stats */}
      <section className="psf-page__section">
        {statsErr && (
          <p
            className="psf-page__note"
            style={{ color: "var(--fabric-red-600)" }}
          >
            Couldn't load stats ({statsErr}).
          </p>
        )}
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
            value={privs.length}
            accent="green"
          />
        </div>
      </section>

      {/* Content shortcuts — quick jump to management lists */}
      <section className="psf-page__section">
        <h2 className="psf-page__section-title">Manage content</h2>
        <div className="psf-quicklinks">
          <QuickLink
            href="/dashboard/content/articles"
            label="Articles"
            show={privs.includes("post_create") || privs.includes("post_edit")}
          />
          <QuickLink
            href="/dashboard/content/banners"
            label="Banners"
            show={privs.includes("post_create")}
          />
          <QuickLink
            href="/dashboard/content/events"
            label="Events"
            show={privs.includes("post_create") || privs.includes("post_edit")}
          />
          <QuickLink
            href="/dashboard/content/galleries"
            label="Gallery"
            show={privs.includes("post_create")}
          />
          <QuickLink
            href="/dashboard/content/partners"
            label="Partners"
            show={privs.includes("post_create")}
          />
          <QuickLink
            href="/dashboard/content/announcements"
            label="Announcements"
            show={privs.includes("announcement_manage")}
          />
          <QuickLink
            href="/dashboard/inbox"
            label="Inbox"
            show={privs.includes("inbox_manage")}
          />
          <QuickLink
            href="/dashboard/staff"
            label="Staff"
            show={privs.includes("user_manage")}
          />
        </div>
      </section>
    </div>
  );
}

function QuickLink({ href, label, show }) {
  if (!show) return null;
  return (
    <Link href={href} className="psf-quicklink">
      {label}
    </Link>
  );
}
