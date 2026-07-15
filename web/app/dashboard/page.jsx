"use client";

import { useLookups } from "@/lib/lookups/useLookups";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/lib/auth/context";
import "./dashboard.css";

const QUICK_ACTIONS = [
  {
    label: "New article",
    href: "/dashboard/content/articles/new",
    priv: "post_create",
    icon: "📝",
  },
  {
    label: "New banner",
    href: "/dashboard/content/banners/new",
    priv: "post_create",
    icon: "🖼️",
  },
  {
    label: "New event",
    href: "/dashboard/content/events/new",
    priv: "post_create",
    icon: "📅",
  },
  {
    label: "New newsletter",
    href: "/dashboard/content/newsletters/new",
    priv: "post_create",
    icon: "📰",
  },
  {
    label: "Add staff",
    href: "/dashboard/staff/new",
    priv: "user_create",
    icon: "👤",
  },
  { label: "Send SMS", href: "/dashboard/sms", priv: "sms_send", icon: "💬" },
];

const MANAGE_LINKS = [
  {
    href: "/dashboard/content/articles",
    label: "Articles",
    privAny: ["post_create", "post_edit"],
  },
  {
    href: "/dashboard/content/newsletters",
    label: "Newsletters",
    privAny: ["post_create", "post_edit"],
  },
  {
    href: "/dashboard/content/banners",
    label: "Banners",
    privAny: ["post_create"],
  },
  {
    href: "/dashboard/content/events",
    label: "Events",
    privAny: ["post_create", "post_edit"],
  },
  {
    href: "/dashboard/content/galleries",
    label: "Gallery",
    privAny: ["post_create"],
  },
  {
    href: "/dashboard/content/partners",
    label: "Partners",
    privAny: ["post_create"],
  },
  {
    href: "/dashboard/content/announcements",
    label: "Announcements",
    privAny: ["announcement_manage"],
  },
  { href: "/dashboard/inbox", label: "Inbox", privAny: ["inbox_manage"] },
  { href: "/dashboard/staff", label: "Staff", privAny: ["user_manage"] },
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
  const { roleName, departmentName } = useLookups();
  const has = (p) => privs.includes(p);
  const hasAny = (arr) => arr.some((p) => privs.includes(p));

  const actions = QUICK_ACTIONS.filter((a) => has(a.priv));
  const manage = MANAGE_LINKS.filter((m) => hasAny(m.privAny));

  const hour = new Date().getHours();
  const greeting =
    hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";

  // Attention items — only surface actionable, non-zero, and privilege-appropriate
  const attention = [];
  if (stats) {
    if (has("post_publish") && stats.articles_review > 0) {
      attention.push({
        label: "Articles awaiting review",
        count: stats.articles_review,
        href: "/dashboard/content/articles?status=review",
        tone: "amber",
      });
    }
    if (has("inbox_manage") && stats.inbox_unread > 0) {
      attention.push({
        label: "Unread inbox messages",
        count: stats.inbox_unread,
        href: "/dashboard/inbox?status=new",
        tone: "blue",
      });
    }
    if (has("inbox_manage") && stats.testimonials_pending > 0) {
      attention.push({
        label: "Testimonials to approve",
        count: stats.testimonials_pending,
        href: "/dashboard/inbox?is_testimonial=true",
        tone: "green",
      });
    }
  }

  return (
    <div className="dash">
      {/* Greeting hero */}
      <div className="dash__hero">
        <div>
          <h1 className="dash__greeting">
            {greeting}, {user.firstname}
          </h1>

          <p className="dash__sub">
            {roleName(user.role_code)} · {departmentName(user.department_code)}{" "}
            · {privs.length} privilege{privs.length === 1 ? "" : "s"}
          </p>
        </div>
        {actions.length > 0 && (
          <div className="dash__quick">
            {actions.map((a) => (
              <Link key={a.href} href={a.href} className="dash__quick-btn">
                <span className="dash__quick-icon">{a.icon}</span>
                {a.label}
              </Link>
            ))}
          </div>
        )}
      </div>

      {statsErr && (
        <p className="dash__err">Couldn't load stats ({statsErr}).</p>
      )}

      {/* Attention row */}
      {attention.length > 0 && (
        <div className="dash__attention">
          {attention.map((a) => (
            <Link
              key={a.label}
              href={a.href}
              className={`dash__alert dash__alert--${a.tone}`}
            >
              <span className="dash__alert-count">{a.count}</span>
              <span className="dash__alert-label">{a.label}</span>
              <span className="dash__alert-arrow">→</span>
            </Link>
          ))}
        </div>
      )}

      {/* Content KPIs */}
      {hasAny(["post_create", "post_edit", "post_publish"]) && (
        <section className="dash__section">
          <h2 className="dash__section-title">Content</h2>
          <div className="dash__kpis">
            <Kpi
              label="Published articles"
              value={stats?.articles_published}
              accent="green"
            />
            <Kpi
              label="In review"
              value={stats?.articles_review}
              accent="amber"
            />
            <Kpi label="Drafts" value={stats?.articles_draft} accent="slate" />
            <Kpi
              label="Newsletters"
              value={stats?.newsletters_published}
              accent="orange"
            />
            <Kpi label="Events" value={stats?.events_total} accent="green" />
            <Kpi
              label="Active banners"
              value={stats?.banners_active}
              accent="orange"
            />
            <Kpi
              label="Galleries"
              value={stats?.galleries_total}
              accent="slate"
            />
            <Kpi
              label="Partners"
              value={stats?.partners_total}
              accent="green"
            />
          </div>
        </section>
      )}

      {/* Org KPIs (people managers only) */}
      {hasAny(["user_manage", "role_manage", "position_manage"]) && (
        <section className="dash__section">
          <h2 className="dash__section-title">Organization</h2>
          <div className="dash__kpis">
            <Kpi
              label="Active staff"
              value={stats?.active_staff}
              accent="green"
            />
            <Kpi
              label="Departments"
              value={stats?.departments}
              accent="orange"
            />
            <Kpi label="Roles" value={stats?.roles} accent="slate" />
            <Kpi label="Positions" value={stats?.positions} accent="green" />
          </div>
        </section>
      )}

      {/* Manage shortcuts */}
      {manage.length > 0 && (
        <section className="dash__section">
          <h2 className="dash__section-title">Manage</h2>
          <div className="dash__manage">
            {manage.map((m) => (
              <Link key={m.href} href={m.href} className="dash__manage-link">
                {m.label}
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function Kpi({ label, value, accent = "green" }) {
  return (
    <div className={`dash__kpi dash__kpi--${accent}`}>
      <span className="dash__kpi-value">{value ?? "—"}</span>
      <span className="dash__kpi-label">{label}</span>
    </div>
  );
}
