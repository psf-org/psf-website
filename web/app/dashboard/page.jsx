"use client";

import Link from "next/link";
import { useMemo } from "react";
import { useAuth } from "@/lib/auth/context";
import { useMenu } from "@/lib/dashboard/menu";
import { useLoad } from "@/components/ui/kit";
import Icon from "@/components/ui/Icon";
import "./dashboard.css";

const ACTIONS = [
  ["Log today's work", "/dashboard/work", null, "clipboard"],
  ["New article", "/dashboard/content/articles/new", "post_create", "file"],
  ["New event", "/dashboard/content/events/new", "post_create", "calendar"],
  ["New success story", "/dashboard/content/stories", "story_manage", "star"],
  ["Add staff", "/dashboard/staff/new", "user_create", "users"],
  ["Send SMS", "/dashboard/sms/new", "sms_send", "message"],
  ["Issue cards", "/dashboard/hr/cards", "card_manage", "card"],
];

function greeting() {
  const h = Number(new Date().toLocaleString("en-GB", { hour: "numeric", hour12: false, timeZone: "Africa/Kigali" }));
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

export default function Overview() {
  const { user } = useAuth();
  const { groups } = useMenu();
  const has = (p) => !p || user.privileges?.includes(p);
  const monday = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
    return d.toISOString().slice(0, 10);
  }, []);
  const week = useLoad(`/api/v1/me/work-entries?date_from=${monday}`);
  const stats = useLoad("/api/v1/dashboard/stats");
  const reviews = useLoad(has("report_review") ? "/api/v1/work/review?status=submitted" : null);
  const s = stats.data || {};
  const w = week.data?.items || [];

  const todo = [
    has("report_review") && reviews.data?.items?.length > 0 && { label: "reports waiting for your review", count: reviews.data.items.length, href: "/dashboard/work/review" },
    has("post_publish") && s.articles_review > 0 && { label: "articles waiting to be published", count: s.articles_review, href: "/dashboard/content/articles" },
    has("inbox_manage") && s.inbox_unread > 0 && { label: "unread messages", count: s.inbox_unread, href: "/dashboard/inbox" },
    has("inbox_manage") && s.testimonials_pending > 0 && { label: "testimonials to approve", count: s.testimonials_pending, href: "/dashboard/inbox" },
  ].filter(Boolean);

  return (
    <div className="ui-page">
      <section className="dash-hero">
        <div>
          <p className="dash-hero__hi">{greeting()},</p>
          <h1>{user.firstname}</h1>
          <p className="dash-hero__sub">{new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Kigali" })}{user.temporary_roles?.length ? ` · acting with temporary role ${user.temporary_roles.join(", ")}` : ""}</p>
        </div>
        <div className="dash-hero__actions">
          {ACTIONS.filter(([, , p]) => has(p)).slice(0, 5).map(([l, href, , icon]) => (
            <Link key={href} href={href} className="dash-hero__btn"><Icon name={icon} size={16} /> {l}</Link>
          ))}
        </div>
      </section>

      <div className="ui-grid ui-grid--4">
        <div className="ui-stat"><span className="ui-stat__label">Logged this week</span><span className="ui-stat__value">{w.length}</span><span className="ui-stat__hint"><Link href="/dashboard/work">Open work log</Link></span></div>
        <div className="ui-stat ui-stat--good"><span className="ui-stat__label">Done this week</span><span className="ui-stat__value">{w.filter((i) => i.status === "done").length}</span></div>
        {has("user_manage") && <div className="ui-stat"><span className="ui-stat__label">Active staff</span><span className="ui-stat__value">{s.active_staff ?? "–"}</span><span className="ui-stat__hint">{s.departments ?? "–"} departments</span></div>}
        {has("post_create") && <div className="ui-stat"><span className="ui-stat__label">Published articles</span><span className="ui-stat__value">{s.articles_published ?? "–"}</span><span className="ui-stat__hint">{s.articles_draft ?? 0} drafts</span></div>}
      </div>

      {todo.length > 0 && (
        <section className="ui-card">
          <div className="ui-card__head"><h2>Needs your attention</h2></div>
          <div className="dash-todo">
            {todo.map((t) => <Link key={t.href + t.label} href={t.href} className="dash-todo__item"><b>{t.count}</b><span>{t.label}</span><Icon name="chevron" size={16} /></Link>)}
          </div>
        </section>
      )}

      <section>
        <h2 className="dash-h2">Your workspace</h2>
        <div className="ui-grid ui-grid--3">
          {groups.map((g) => (
            <div key={g.key} className="ui-card dash-group">
              <div className="dash-group__head"><span className="dash-group__icon"><Icon name={g.icon} /></span><h3>{g.label}</h3></div>
              <ul>{g.items.slice(0, 6).map((i) => <li key={i.key}><Link href={i.href}>{i.label}</Link></li>)}</ul>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
