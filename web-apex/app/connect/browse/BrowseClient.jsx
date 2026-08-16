"use client";

import { useState, useEffect, useCallback } from "react";
import { SITE } from "@/config/site";
import Icon from "@/components/common/Icon";
import ProfileCard from "@/components/connect/ProfileCard";

const API = `${(SITE.apiBase || "").replace(/\/$/, "")}/api/v1/public/connect/profiles`;

const PURPOSE_FILTERS = [
  { value: "", label: "Any interest" },
  { value: "investment", label: "Open to investment" },
  { value: "distribution", label: "Looking for distributors" },
  { value: "export", label: "Exporting" },
  { value: "partnership", label: "Seeking partners" },
];

export default function BrowseClient({
  sectors,
  countries,
  initial,
  initialSector,
  initialCountry,
}) {
  const [q, setQ] = useState("");
  const [sector, setSector] = useState(initialSector || "");
  const [country, setCountry] = useState(initialCountry || "");
  const [interest, setInterest] = useState("");
  const [exhibitorsOnly, setExhibitorsOnly] = useState(false);
  const [page, setPage] = useState(1);

  const [data, setData] = useState(initial);
  const [loading, setLoading] = useState(false);
  const [touched, setTouched] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ page: String(page), size: "24" });
      if (q.trim()) qs.set("q", q.trim());
      if (sector) qs.set("sector_id", String(sector));
      if (country) qs.set("country", country);
      if (interest) qs.set("interest", interest);
      if (exhibitorsOnly) qs.set("exhibitors_only", "true");
      const res = await fetch(`${API}?${qs.toString()}`);
      setData(await res.json());
    } catch {
      setData({ items: [], total: 0, pages: 0 });
    } finally {
      setLoading(false);
    }
  }, [q, sector, country, interest, exhibitorsOnly, page]);

  // Debounce so typing doesn't hammer the API; skip the very first render
  // because the server already gave us results.
  useEffect(() => {
    if (!touched) return;
    const t = setTimeout(load, 300);
    return () => clearTimeout(t);
  }, [load, touched]);

  function change(setter) {
    return (value) => {
      setTouched(true);
      setPage(1);
      setter(value);
    };
  }

  const items = data.items || [];

  return (
    <>
      <div className="ct-filters">
        <div className="ct-filters__search">
          <Icon name="search" size={16} />
          <input
            type="search"
            placeholder="Search by name, product, or what they're looking for"
            value={q}
            onChange={(e) => change(setQ)(e.target.value)}
          />
        </div>

        <div className="ct-filters__row">
          <select
            value={sector}
            onChange={(e) => change(setSector)(e.target.value)}
          >
            <option value="">All sectors</option>
            {sectors.map((s) => (
              <option key={s.sector_id} value={s.sector_id}>
                {s.name_en} ({s.profile_count})
              </option>
            ))}
          </select>

          <select
            value={country}
            onChange={(e) => change(setCountry)(e.target.value)}
          >
            <option value="">All countries</option>
            {countries.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            value={interest}
            onChange={(e) => change(setInterest)(e.target.value)}
          >
            {PURPOSE_FILTERS.map((p) => (
              <option key={p.value} value={p.value}>
                {p.label}
              </option>
            ))}
          </select>

          <label className="ct-check">
            <input
              type="checkbox"
              checked={exhibitorsOnly}
              onChange={(e) => change(setExhibitorsOnly)(e.target.checked)}
            />
            Expo exhibitors only
          </label>
        </div>
      </div>

      <div className="ct-count">
        {loading ? "Searching…" : `${data.total || 0} businesses`}
      </div>

      {items.length === 0 && !loading ? (
        <div className="ct-empty">
          <Icon name="search" size={36} color="#94a3b8" />
          <p>No businesses match these filters yet.</p>
          <p className="ct-empty__hint">
            Try a broader search, or{" "}
            <a href="/connect/register">list your business</a>.
          </p>
        </div>
      ) : (
        <div className="ct-grid">
          {items.map((p) => (
            <ProfileCard key={p.profile_id} profile={p} />
          ))}
        </div>
      )}

      {(data.pages || 0) > 1 && (
        <div className="ct-pager">
          <button
            type="button"
            onClick={() => {
              setTouched(true);
              setPage((p) => Math.max(1, p - 1));
            }}
            disabled={page <= 1}
          >
            Previous
          </button>
          <span>
            Page {data.page} of {data.pages}
          </span>
          <button
            type="button"
            onClick={() => {
              setTouched(true);
              setPage((p) => p + 1);
            }}
            disabled={page >= data.pages}
          >
            Next
          </button>
        </div>
      )}
    </>
  );
}
