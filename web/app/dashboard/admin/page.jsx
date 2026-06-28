"use client";

import Link from "next/link";
import { useAuth } from "@/lib/auth/context";

const ADMIN_SECTIONS = [
  {
    label: "Roles & Privileges",
    href: "/dashboard/admin/roles",
    description:
      "Control what each staff role can do. Assign privileges, create roles, audit changes.",
    icon: "🔑",
    privilege: "role_manage",
  },
  // Future admin sections (e.g. system settings, API keys) can be added here
];

export default function AdminLandingPage() {
  const { user } = useAuth();
  const userPrivileges = user?.privileges || [];

  const visible = ADMIN_SECTIONS.filter((s) =>
    userPrivileges.includes(s.privilege),
  );

  return (
    <div className="psf-page">
      <div className="psf-page__header">
        <h1 className="psf-page__title">Administration</h1>
        <p className="psf-page__lead">
          Super-admin tools for managing roles, privileges, and system-level
          configuration.
        </p>
      </div>

      {visible.length === 0 ? (
        <section className="psf-profile__section">
          <p
            className="psf-page__note"
            style={{ textAlign: "center", padding: "var(--fabric-space-6)" }}
          >
            You don't have administrative privileges. Contact your super admin
            if you need access.
          </p>
        </section>
      ) : (
        <section className="psf-profile__section">
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))",
              gap: "var(--fabric-space-3)",
            }}
          >
            {visible.map((s) => (
              <Link
                key={s.href}
                href={s.href}
                style={{
                  display: "block",
                  textDecoration: "none",
                  color: "inherit",
                }}
              >
                <div
                  style={{
                    background: "white",
                    border: "1px solid var(--fabric-gray-200)",
                    padding: "var(--fabric-space-4)",
                    borderRadius: "var(--fabric-radius-lg)",
                    transition: "border-color 0.15s, transform 0.15s",
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.borderColor =
                      "var(--fabric-green-500)";
                    e.currentTarget.style.transform = "translateY(-2px)";
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.borderColor =
                      "var(--fabric-gray-200)";
                    e.currentTarget.style.transform = "translateY(0)";
                  }}
                >
                  <div style={{ fontSize: "2em", marginBottom: 8 }}>
                    {s.icon}
                  </div>
                  <h3 style={{ margin: 0, color: "var(--fabric-green-700)" }}>
                    {s.label}
                  </h3>
                  <p
                    style={{
                      margin: "8px 0 0 0",
                      color: "var(--fabric-gray-600)",
                      fontSize: "0.9em",
                    }}
                  >
                    {s.description}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
