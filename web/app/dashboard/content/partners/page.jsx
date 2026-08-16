"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/lib/auth/context";
import { listPartners } from "@/lib/partners/api";

const CATEGORIES = [
  "platinum",
  "gold",
  "silver",
  "bronze",
  "media",
  "institutional",
  "standard",
];

export default function PartnersListPage() {
  const { accessToken } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [filterCategory, setFilterCategory] = useState("");

  const load = useCallback(async () => {
    if (!accessToken) return;
    setError(null);
    try {
      setData(
        await listPartners(
          accessToken,
          filterCategory ? { category: filterCategory } : {},
        ),
      );
    } catch (e) {
      setError(e.body?.detail || e.message);
    }
  }, [accessToken, filterCategory]);

  useEffect(() => {
    load();
  }, [load]);

  // Group by category for clearer display
  const grouped = data ? groupByCategory(data.items) : new Map();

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
          <h1 className="psf-page__title">Partners</h1>
          <p className="psf-page__lead">
            Sponsor and partner directory shown on the public site.
          </p>
        </div>
        <Link
          href="/dashboard/content/partners/new"
          className="psf-auth__submit"
          style={{ maxWidth: "200px" }}
        >
          + New partner
        </Link>
      </div>

      {error && (
        <div className="psf-auth__alert psf-auth__alert--error">{error}</div>
      )}

      <section className="psf-profile__section">
        <div
          className="psf-profile__field"
          style={{ marginBottom: "var(--fabric-space-3)" }}
        >
          <label className="fabric-label">Filter by category</label>
          <select
            className="fabric-input"
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
          >
            <option value="">All categories</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        {data &&
          Array.from(grouped.entries()).map(([cat, partners]) => (
            <div key={cat} style={{ marginBottom: "var(--fabric-space-5)" }}>
              <h3
                style={{
                  color: "var(--fabric-orange-600)",
                  marginBottom: "var(--fabric-space-3)",
                  fontSize: "0.85rem",
                  textTransform: "uppercase",
                  letterSpacing: "0.1em",
                }}
              >
                {cat} ({partners.length})
              </h3>
              <div className="psf-partner-grid">
                {partners.map((p) => (
                  <Link
                    key={p.partner_id}
                    href={`/dashboard/content/partners/${p.partner_id}`}
                    className="psf-partner-tile"
                  >
                    <div className="psf-partner-tile__logo">
                      {p.logo_path ? (
                        <img src={p.logo_path} alt={p.name} />
                      ) : (
                        <div className="psf-partner-tile__placeholder">🏢</div>
                      )}
                    </div>
                    <div className="psf-partner-tile__name">{p.name}</div>
                    {!p.is_active && (
                      <div className="psf-partner-tile__inactive">Inactive</div>
                    )}
                  </Link>
                ))}
              </div>
            </div>
          ))}

        {data && data.items.length === 0 && (
          <p
            className="psf-page__note"
            style={{ textAlign: "center", padding: "var(--fabric-space-6)" }}
          >
            No partners yet.
          </p>
        )}
      </section>
    </div>
  );
}

function groupByCategory(items) {
  const map = new Map();
  // Initialize in canonical order
  for (const c of CATEGORIES) map.set(c, []);
  for (const p of items) {
    if (!map.has(p.category)) map.set(p.category, []);
    map.get(p.category).push(p);
  }
  // Remove empty groups
  for (const [k, v] of Array.from(map.entries())) {
    if (v.length === 0) map.delete(k);
  }
  return map;
}
