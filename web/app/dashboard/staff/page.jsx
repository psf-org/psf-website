"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/lib/auth/context";
import { listStaff } from "@/lib/staff/api";

export default function StaffListPage() {
  const { accessToken } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [filters, setFilters] = useState({
    status: "active",
    role: "",
    department: "",
    q: "",
  });
  const [page, setPage] = useState(1);

  const load = useCallback(async () => {
    if (!accessToken) return;
    setError(null);
    try {
      const res = await listStaff(accessToken, { ...filters, page, size: 20 });
      setData(res);
    } catch (e) {
      setError(e.body?.detail || e.message);
    }
  }, [accessToken, filters, page]);

  useEffect(() => {
    load();
  }, [load]);

  function applyFilter(key, value) {
    setPage(1);
    setFilters((f) => ({ ...f, [key]: value }));
  }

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
          <h1 className="psf-page__title">Staff</h1>
          <p className="psf-page__lead">Manage PSF employee accounts.</p>
        </div>
        <Link
          href="/dashboard/staff/new"
          className="psf-auth__submit"
          style={{ maxWidth: "180px" }}
        >
          + New staff
        </Link>
      </div>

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
              placeholder="Name, username, or email"
              value={filters.q}
              onChange={(e) => applyFilter("q", e.target.value)}
            />
          </div>
          <div className="psf-profile__field">
            <label className="fabric-label">Status</label>
            <select
              className="fabric-input"
              value={filters.status}
              onChange={(e) => applyFilter("status", e.target.value)}
            >
              <option value="">All</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
              <option value="suspended">Suspended</option>
              <option value="pending">Pending</option>
            </select>
          </div>
          <div className="psf-profile__field">
            <label className="fabric-label">Role</label>
            <input
              className="fabric-input"
              placeholder="e.g. R02"
              value={filters.role}
              onChange={(e) => applyFilter("role", e.target.value)}
            />
          </div>
          <div className="psf-profile__field">
            <label className="fabric-label">Department</label>
            <input
              className="fabric-input"
              placeholder="e.g. DP07"
              value={filters.department}
              onChange={(e) => applyFilter("department", e.target.value)}
            />
          </div>
        </div>

        {error && (
          <div className="psf-auth__alert psf-auth__alert--error" role="alert">
            {error}
          </div>
        )}

        {data && (
          <>
            <div className="psf-staff__table-wrap">
              <table className="psf-staff__table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Username</th>
                    <th>Email</th>
                    <th>Role · Dept · Position</th>
                    <th>Status</th>
                    <th>Last login</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((s) => (
                    <tr key={s.user_id}>
                      <td>
                        <Link
                          href={`/dashboard/staff/${s.user_id}`}
                          className="psf-staff__name-link"
                        >
                          {s.full_name}
                        </Link>
                      </td>
                      <td className="psf-staff__mono">{s.username}</td>
                      <td className="psf-staff__mono">{s.email}</td>
                      <td className="psf-staff__mono">
                        {s.role_code} · {s.department_code || "—"} ·{" "}
                        {s.position_code || "—"}
                      </td>
                      <td>
                        <span
                          className={`psf-staff__status psf-staff__status--${s.status}`}
                        >
                          {s.status}
                        </span>
                      </td>
                      <td className="psf-page__note">
                        {s.last_login_at
                          ? new Date(s.last_login_at).toLocaleString()
                          : "never"}
                      </td>
                      <td>
                        <Link
                          href={`/dashboard/staff/${s.user_id}`}
                          className="psf-staff__row-action"
                        >
                          Edit
                        </Link>
                      </td>
                    </tr>
                  ))}
                  {data.items.length === 0 && (
                    <tr>
                      <td
                        colSpan={7}
                        style={{
                          textAlign: "center",
                          color: "var(--fabric-gray-500)",
                        }}
                      >
                        No staff match these filters.
                      </td>
                    </tr>
                  )}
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
