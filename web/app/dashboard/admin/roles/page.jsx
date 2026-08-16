"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/lib/auth/context";
import { listRoles } from "@/lib/admin/roles/api";

export default function RolesListPage() {
  const { accessToken } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    if (!accessToken) return;
    setError(null);
    try {
      setData(await listRoles(accessToken));
    } catch (e) {
      setError(e.body?.detail || e.message);
    }
  }, [accessToken]);

  useEffect(() => {
    load();
  }, [load]);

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
          <h1 className="psf-page__title">Roles & Privileges</h1>
          <p className="psf-page__lead">
            Control what each staff role can do. Toggle privileges per role to
            grant publishing, user management, communications, and other
            capabilities.
          </p>
        </div>
        <Link
          href="/dashboard/admin/roles/new"
          className="psf-auth__submit"
          style={{ maxWidth: "200px" }}
        >
          + New role
        </Link>
      </div>

      {error && (
        <div className="psf-auth__alert psf-auth__alert--error">{error}</div>
      )}

      <section className="psf-profile__section">
        {data && (
          <div className="psf-staff__table-wrap">
            <table className="psf-staff__table">
              <thead>
                <tr>
                  <th style={{ width: 80 }}>Code</th>
                  <th>Role name</th>
                  <th>Description</th>
                  <th style={{ width: 100, textAlign: "right" }}>Privileges</th>
                  <th style={{ width: 100, textAlign: "right" }}>Staff</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((r) => (
                  <tr key={r.role_code}>
                    <td className="psf-staff__mono">{r.role_code}</td>
                    <td>
                      <Link
                        href={`/dashboard/admin/roles/${r.role_code}`}
                        className="psf-staff__name-link"
                      >
                        {r.name}
                      </Link>
                      {r.is_protected && (
                        <span
                          style={{
                            marginLeft: 8,
                            fontSize: "0.7rem",
                            color: "var(--fabric-orange-600)",
                            fontWeight: 600,
                          }}
                        >
                          🔒 PROTECTED
                        </span>
                      )}
                    </td>
                    <td
                      style={{
                        color: "var(--fabric-gray-600)",
                        fontSize: "0.9em",
                      }}
                    >
                      {r.description}
                    </td>
                    <td style={{ textAlign: "right", fontWeight: 600 }}>
                      {r.privilege_count}
                    </td>
                    <td style={{ textAlign: "right", fontWeight: 600 }}>
                      {r.staff_count}
                    </td>
                    <td>
                      <Link
                        href={`/dashboard/admin/roles/${r.role_code}`}
                        className="psf-staff__row-action"
                      >
                        Edit
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
