"use client";

import Link from "next/link";
import { useState, useEffect, useCallback } from "react";
import { useSearchParams } from "next/navigation";
import { useAuth } from "@/lib/auth/context";
import { listProfiles, setProfileStatus, getSectors } from "@/lib/connect/api";
import "../connect.css";

export default function ConnectProfilesPage() {
  const { accessToken } = useAuth();
  const params = useSearchParams();
  const [data, setData] = useState(null);
  const [sectors, setSectors] = useState([]);
  const [filters, setFilters] = useState({
    status: params.get("status") || "pending",
    q: "",
    country: "",
  });
  const [page, setPage] = useState(1);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState(null);

  const load = useCallback(async () => {
    if (!accessToken) return;
    try {
      setData(await listProfiles(accessToken, { ...filters, page, size: 20 }));
    } catch (e) {
      setError(e.message);
    }
  }, [accessToken, filters, page]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (accessToken)
      getSectors(accessToken)
        .then(setSectors)
        .catch(() => {});
  }, [accessToken]);

  const sectorName = (id) =>
    sectors.find((s) => s.sector_id === id)?.name_en || "—";

  async function act(profile, status) {
    if (
      status === "rejected" &&
      !confirm(
        `Reject ${profile.display_name}? They won't appear in the directory.`,
      )
    )
      return;
    setBusy(profile.profile_id);
    setError(null);
    setNotice(null);
    try {
      await setProfileStatus(accessToken, profile.profile_id, { status });
      setNotice(
        status === "verified"
          ? `${profile.display_name} is live — they've been texted their management link.`
          : `${profile.display_name} set to ${status}.`,
      );
      load();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(null);
    }
  }

  async function toggleFeatured(p) {
    setBusy(p.profile_id);
    try {
      await setProfileStatus(accessToken, p.profile_id, {
        status: p.status,
        is_featured: !p.is_featured,
      });
      load();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(null);
    }
  }

  function change(key, value) {
    setPage(1);
    setFilters((f) => ({ ...f, [key]: value }));
  }

  return (
    <div className="psf-page">
      <div className="psf-page__header cn-header">
        <div>
          <h1 className="psf-page__title">Business profiles</h1>
          <p className="psf-page__lead">
            Review new profiles before they appear publicly. Verifying sends an
            SMS with their self-service link.
          </p>
        </div>
        <div className="cn-header__links">
          <Link
            href="/dashboard/connect"
            className="fabric-button fabric-button--ghost"
          >
            ← Overview
          </Link>
          <Link
            href="/dashboard/connect/profiles/new"
            className="psf-auth__submit"
            style={{ maxWidth: 190 }}
          >
            + Add a business
          </Link>
        </div>
      </div>

      {error && (
        <div className="psf-auth__alert psf-auth__alert--error">{error}</div>
      )}
      {notice && (
        <div className="psf-auth__alert psf-auth__alert--info">{notice}</div>
      )}

      <section className="psf-profile__section">
        <div
          className="psf-profile__grid"
          style={{ marginBottom: "var(--fabric-space-3)" }}
        >
          <div className="psf-profile__field">
            <label className="fabric-label">Search</label>
            <input
              className="fabric-input"
              type="search"
              placeholder="Name, product, or what they seek"
              value={filters.q}
              onChange={(e) => change("q", e.target.value)}
            />
          </div>
          <div className="psf-profile__field">
            <label className="fabric-label">Status</label>
            <select
              className="fabric-input"
              value={filters.status}
              onChange={(e) => change("status", e.target.value)}
            >
              <option value="pending">Pending review</option>
              <option value="verified">Verified</option>
              <option value="rejected">Rejected</option>
              <option value="suspended">Suspended</option>
              <option value="">All</option>
            </select>
          </div>
          <div className="psf-profile__field">
            <label className="fabric-label">Country</label>
            <input
              className="fabric-input"
              value={filters.country}
              onChange={(e) => change("country", e.target.value)}
              placeholder="e.g. Kenya"
            />
          </div>
        </div>

        {data && data.items.length === 0 && (
          <p className="psf-page__note cn-empty">
            No profiles match these filters.
          </p>
        )}

        {data && data.items.length > 0 && (
          <>
            <div className="psf-staff__table-wrap">
              <table className="psf-staff__table">
                <thead>
                  <tr>
                    <th>Business</th>
                    <th>Sector</th>
                    <th>Location</th>
                    <th>Contact</th>
                    <th>Source</th>
                    <th>Status</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((p) => (
                    <tr key={p.profile_id}>
                      <td>
                        <div className="cn-profile">
                          <a
                            href={`/dashboard/connect/profiles/${p.slug}`}
                            className="cn-profile__link"
                          >
                            <strong>{p.display_name}</strong>
                          </a>
                          {p.tagline && (
                            <span className="cn-profile__tag">{p.tagline}</span>
                          )}
                          <span className="cn-profile__type">
                            {p.profile_type}
                          </span>
                        </div>
                      </td>
                      <td>{sectorName(p.sector_id)}</td>
                      <td>
                        {p.city ? `${p.city}, ` : ""}
                        {p.country}
                      </td>
                      <td>
                        <div className="cn-contact">
                          <span>{p.contact_name}</span>
                          <span className="cn-mono">{p.phone}</span>
                          {p.email && (
                            <span className="cn-profile__tag">{p.email}</span>
                          )}
                        </div>
                      </td>
                      <td className="psf-page__note">
                        {p.source.replace("_", " ")}
                      </td>
                      <td>
                        <span
                          className={`psf-staff__status psf-staff__status--${p.status}`}
                        >
                          {p.status}
                        </span>
                        {p.is_featured && (
                          <span className="cn-featured">★ featured</span>
                        )}
                      </td>
                      <td>
                        <div className="cn-actions">
                          {p.status !== "verified" && (
                            <button
                              type="button"
                              className="fabric-button fabric-button--ghost"
                              disabled={busy === p.profile_id}
                              onClick={() => act(p, "verified")}
                            >
                              Verify
                            </button>
                          )}
                          {p.status === "verified" && (
                            <button
                              type="button"
                              className="fabric-button fabric-button--ghost"
                              disabled={busy === p.profile_id}
                              onClick={() => toggleFeatured(p)}
                            >
                              {p.is_featured ? "Unfeature" : "Feature"}
                            </button>
                          )}
                          {p.status !== "rejected" && (
                            <button
                              type="button"
                              className="fabric-button fabric-button--danger"
                              disabled={busy === p.profile_id}
                              onClick={() => act(p, "rejected")}
                            >
                              Reject
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="psf-staff__paginate">
              <span className="psf-page__note">
                {data.total} total · page {data.page} of {data.pages || 1}
              </span>
              <div style={{ display: "flex", gap: "var(--fabric-space-2)" }}>
                <button
                  type="button"
                  className="fabric-button fabric-button--ghost"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page <= 1}
                >
                  Previous
                </button>
                <button
                  type="button"
                  className="fabric-button fabric-button--ghost"
                  onClick={() => setPage((p) => p + 1)}
                  disabled={page >= (data.pages || 1)}
                >
                  Next
                </button>
              </div>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
