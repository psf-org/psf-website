"use client";
import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth/context";
import DonutChart from "./DonutChart";
import "./analytics.css";
const PUBLIC_SITE = (process.env.NEXT_PUBLIC_PUBLIC_SITE_URL || "https://psf.org.rw").replace(/\/$/, "");
const SECTION_LABEL = {
home: "Home page", publications: "News & publications", events: "Events", leadership: "Leadership",
clusters: "Clusters", membership: "Membership", about: "About", services: "Services", contact: "Contact",
"trade-missions": "Trade missions", gallery: "Gallery", stories: "Success stories", newsletters: "Newsletters",
staff: "Staff", connect: "Business connect", verify: "Document check",
};
// GUIDE-025: the trend is shown per day, week or month (tabs), and the details sit in tabs instead of one long page.
const PERIODS = [
{ key: "week", label: "7 days", days: 7, by: "day" },
{ key: "days", label: "Days", days: 30, by: "day" },
{ key: "weeks", label: "Weeks", days: 91, by: "week" },
{ key: "months", label: "Months", days: 365, by: "month" },
];
const TABS = [
{ key: "overview", label: "Overview" },
{ key: "articles", label: "Articles" },
{ key: "pages", label: "Pages & sections" },
{ key: "sources", label: "Sources & countries" },
];
function bucket(daily, by) {
if (by === "day") return daily.map((d) => ({ key: d.date, label: d.date.slice(5), title: d.date, views: d.views }));
const out = new Map();
for (const d of daily) {
const dt = new Date(`${d.date}T00:00:00`);
let key, label;
if (by === "month") {
key = d.date.slice(0, 7);
label = dt.toLocaleDateString("en-GB", { month: "short", year: "2-digit" });
} else {
const monday = new Date(dt);
monday.setDate(dt.getDate() - ((dt.getDay() + 6) % 7));
key = monday.toISOString().slice(0, 10);
label = monday.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}
const b = out.get(key) || { key, label, title: by === "month" ? label : `Week of ${label}`, views: 0 };
b.views += d.views;
out.set(key, b);
}
return [...out.values()];
}
export default function AnalyticsViewsPage() {
const { accessToken } = useAuth();
const [report, setReport] = useState(null);
const [period, setPeriod] = useState(PERIODS[1]);
const [tab, setTab] = useState("overview");
const days = period.days;
const [loading, setLoading] = useState(true);
const [err, setErr] = useState(null);
useEffect(() => {
if (!accessToken) return;
let cancelled = false;
setLoading(true);
(async () => {
try {
const r = await fetch(`/api/v1/analytics/views?days=${days}`, {
headers: { Authorization: `Bearer ${accessToken}` },
credentials: "include",
});
if (!r.ok) throw new Error(`HTTP ${r.status}`);
const data = await r.json();
if (!cancelled) setReport(data);
} catch (e) {
if (!cancelled) setErr(e.message);
} finally {
if (!cancelled) setLoading(false);
}
})();
return () => {
cancelled = true;
};
}, [accessToken, days]);
const ov = report?.overview;
const series = bucket(report?.daily || [], period.by);
const maxDaily = Math.max(1, ...series.map((d) => d.views));
const show = (k) => tab === k;
return (
<div className="an">
<div className="an__head">
<div>
<h1 className="an__title">Page views</h1>
<p className="an__sub">{ov?.period_label || "Traffic overview"}</p>
</div>
<div className="an__range">
{PERIODS.map((p) => (
<button
key={p.key}
className={`an__range-btn ${period.key === p.key ? "an__range-btn--active" : ""}`}
onClick={() => setPeriod(p)}
>
{p.label}
</button>
))}
</div>
</div>
{loading && <p className="an__note">Loading…</p>}
{err && (
<p className="an__note an__note--err">
Couldn't load analytics ({err}).
</p>
)}
{report && !loading && (
<>
{/* Overview cards */}
<div className="an__cards">
<div className="an__card">
<span className="an__card-value">
{ov.total_views.toLocaleString()}
</span>
<span className="an__card-label">Total views</span>
</div>
<div className="an__card">
<span className="an__card-value">
{ov.unique_sessions.toLocaleString()}
</span>
<span className="an__card-label">Unique sessions</span>
</div>
<div className="an__card">
<span className="an__card-value">
{ov.unique_sessions
? (ov.total_views / ov.unique_sessions).toFixed(1)
: "0"}
</span>
<span className="an__card-label">Views / session</span>
</div>
</div>
<div className="an__tabs" role="tablist">
{TABS.map((t) => (
<button key={t.key} role="tab" aria-selected={tab === t.key} className={`an__tab${tab === t.key ? " is-on" : ""}`} onClick={() => setTab(t.key)}>{t.label}</button>
))}
</div>
{ov.total_views === 0 ? (
<div className="an__empty">
No page views recorded in this period yet. Views appear here once
visitors browse the public site (bots are excluded).
</div>
) : (
<div className="an__grid">
{/* Trend: per day, week or month */}
{show("overview") && <div className="an__panel an__panel--wide">
<h2 className="an__panel-title">Views per {period.by}</h2>
<div className={`an__bars an__bars--${period.by}`}>
{series.map((d) => (
<div
key={d.key}
className="an__bar-col"
title={`${d.title}: ${d.views.toLocaleString()} views`}
>
<div
className="an__bar"
style={{
height: `${Math.max(4, (d.views / maxDaily) * 125)}px`,
}}
/>
<span className="an__bar-value">{d.views > 0 && period.by !== "day" ? d.views.toLocaleString() : ""}</span>
<span className="an__bar-label">{d.label}</span>
</div>
))}
</div>
</div>}
{/* Devices donut */}
{show("overview") && <div className="an__panel">
<h2 className="an__panel-title">Devices</h2>
<DonutChart
data={(report.devices || []).map((d) => ({
label: d.ua_class,
value: d.views,
}))}
/>
</div>}
{/* Articles: what people read */}
{show("articles") && <div className="an__panel an__panel--full">
<h2 className="an__panel-title">Most read articles</h2>
{(report.top_articles || []).length === 0 ? (
<p className="an__note">No article was opened in this period.</p>
) : (
<table className="an__table">
<thead>
<tr><th>Article</th><th>Views</th><th>Readers</th><th title="Since the article was published">All time</th></tr>
</thead>
<tbody>
{report.top_articles.map((a) => (
<tr key={a.slug}>
<td>
<a href={`${PUBLIC_SITE}/publications/${a.slug}`} target="_blank" rel="noopener noreferrer">{a.title}</a>
{a.published_at && <small> · {new Date(a.published_at).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}</small>}
</td>
<td>{a.views.toLocaleString()}</td>
<td>{a.readers.toLocaleString()}</td>
<td>{a.total_views.toLocaleString()}</td>
</tr>
))}
</tbody>
</table>
)}
</div>}
{/* Sections */}
{show("pages") && <div className="an__panel">
<h2 className="an__panel-title">Site sections</h2>
<ul className="an__toplist">
{(report.sections || []).map((x) => (
<li key={x.section} className="an__toprow">
<span className="an__toppath">{SECTION_LABEL[x.section] || x.section}</span>
<span className="an__topviews">{x.views.toLocaleString()}</span>
</li>
))}
</ul>
</div>}
{/* Top pages */}
{show("pages") && <div className="an__panel an__panel--wide">
<h2 className="an__panel-title">Top pages</h2>
<ul className="an__toplist">
{(report.top_pages || []).map((p) => (
<li key={p.path} className="an__toprow">
<span className="an__toppath">{p.path}</span>
<span className="an__topviews">
{p.views.toLocaleString()}
</span>
</li>
))}
</ul>
</div>}
{/* Where visitors come from */}
{show("sources") && (report.referrers || []).length === 0 && (report.countries || []).length === 0 && (
<p className="an__note">No referrer or country data in this period.</p>
)}
{show("sources") && (report.referrers || []).length > 0 && (
<div className="an__panel">
<h2 className="an__panel-title">Coming from</h2>
<ul className="an__toplist">
{report.referrers.map((r) => (
<li key={r.host} className="an__toprow">
<span className="an__toppath">{r.host}</span>
<span className="an__topviews">{r.views.toLocaleString()}</span>
</li>
))}
</ul>
</div>
)}
{/* Countries */}
{show("sources") && (report.countries || []).length > 0 && (
<div className="an__panel">
<h2 className="an__panel-title">Countries</h2>
<ul className="an__toplist">
{report.countries.map((c) => (
<li key={c.country_code} className="an__toprow">
<span className="an__toppath">{c.country_code}</span>
<span className="an__topviews">
{c.views.toLocaleString()}
</span>
</li>
))}
</ul>
</div>
)}
</div>
)}
</>
)}
</div>
);
}
