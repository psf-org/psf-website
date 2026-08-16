"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/lib/auth/context";
import {
  listAnnouncements,
  changeAnnouncementStatus,
} from "@/lib/admin/announcements/api";
import { TYPE_LABELS, STATUS_VARIANT } from "@/lib/admin/announcements/labels";

function AnnouncementCard({ a, onQuickAction }) {
  const tl = TYPE_LABELS[a.announcement_type] || {
    display: a.announcement_type,
    icon: "📢",
  };
  return (
    <Link
      href={`/dashboard/content/announcements/${a.announcement_id}`}
      className="psf-staff__name-link"
      style={{ display: "block", textDecoration: "none", color: "inherit" }}
    >
      <div
        style={{
          background: a.background_color || "#1a1a1a",
          color: "white",
          padding: "var(--fabric-space-3) var(--fabric-space-4)",
          borderRadius: "var(--fabric-radius-lg)",
          marginBottom: "var(--fabric-space-2)",
          borderLeft: a.requires_super_admin
            ? "4px solid var(--fabric-orange-500)"
            : "none",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "var(--fabric-space-3)",
          }}
        >
          <div>
            <div style={{ fontSize: "0.75em", opacity: 0.75 }}>
              {tl.icon} {tl.display}
              {a.requires_super_admin && " · 🔒"} ·{" "}
              {a.layout_variant.replace("_", " ")}
            </div>
            <div style={{ fontWeight: 700, fontSize: "1em", marginTop: 4 }}>
              {a.title_en || "(untitled)"}
            </div>
            <div style={{ fontSize: "0.8em", opacity: 0.7, marginTop: 4 }}>
              {new Date(a.starts_at).toLocaleDateString()} →{" "}
              {new Date(a.ends_at).toLocaleDateString()}
            </div>
          </div>
          <span
            className={`psf-staff__status psf-staff__status--${STATUS_VARIANT[a.status]}`}
            style={{ flexShrink: 0 }}
          >
            {a.status}
          </span>
        </div>
      </div>
    </Link>
  );
}

export default function AnnouncementsListPage() {
  const { accessToken } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    if (!accessToken) return;
    setError(null);
    try {
      setData(await listAnnouncements(accessToken));
    } catch (e) {
      setError(e.body?.detail || e.message);
    }
  }, [accessToken]);

  useEffect(() => {
    load();
  }, [load]);

  if (!data)
    return (
      <div className="psf-page">
        <p>Loading announcements…</p>
      </div>
    );

  const sections = [
    {
      label: "Active now",
      key: "items_active",
      hint: "Currently visible to public",
    },
    {
      label: "Scheduled",
      key: "items_scheduled",
      hint: "Published but starts later",
    },
    { label: "Drafts", key: "items_draft", hint: "Not visible to public yet" },
    { label: "Hidden", key: "items_hidden", hint: "Manually hidden by admin" },
    { label: "Archived", key: "items_archived", hint: "Past announcements" },
  ];

  return (
    <div className="psf-page">
      <div
        className="psf-page__header"
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: "var(--fabric-space-3)",
        }}
      >
        <div>
          <h1 className="psf-page__title">Top-bar announcements</h1>
          <p className="psf-page__lead">
            Site-wide announcement strip: commemoration (Kwibuka), membership
            renewals, expo promos, and super-admin custom messages. Only one
            announcement displays at a time — the one with the lowest
            display_order whose status is "published" and within its date
            window.
          </p>
        </div>
        <Link
          href="/dashboard/content/announcements/new"
          className="psf-auth__submit"
          style={{ maxWidth: "220px" }}
        >
          + New announcement
        </Link>
      </div>

      {error && (
        <div className="psf-auth__alert psf-auth__alert--error">{error}</div>
      )}

      {sections.map(({ label, key, hint }) => {
        const items = data[key];
        if (!items || items.length === 0) return null;
        return (
          <section className="psf-profile__section" key={key}>
            <h2 className="psf-profile__section-title">
              {label}{" "}
              <span
                style={{
                  color: "var(--fabric-gray-500)",
                  fontWeight: 400,
                  fontSize: "0.85em",
                }}
              >
                ({items.length}) — {hint}
              </span>
            </h2>
            {items.map((a) => (
              <AnnouncementCard
                key={a.announcement_id}
                a={a}
                onQuickAction={load}
              />
            ))}
          </section>
        );
      })}

      {data.total === 0 && (
        <section className="psf-profile__section">
          <p
            className="psf-page__note"
            style={{ textAlign: "center", padding: "var(--fabric-space-6)" }}
          >
            No announcements yet. Click "+ New announcement" to add the first
            one.
          </p>
        </section>
      )}
    </div>
  );
}
