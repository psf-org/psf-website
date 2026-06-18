"use client";

import Link from "next/link";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth/context";

export default function DashboardPage() {
  const router = useRouter();
  const { user, isLoading, logout } = useAuth();

  useEffect(() => {
    if (!isLoading && !user) router.push("/login");
    if (!isLoading && user?.must_change_password)
      router.push("/login/change-password");
  }, [isLoading, user, router]);

  if (isLoading || !user) {
    return (
      <main className="psf-auth">
        <div>Loading…</div>
      </main>
    );
  }

  return (
    <div className="fabric-shell">
      <aside className="fabric-shell__sidebar">
        <div className="fabric-shell__brand">PSF Accounts</div>

        <div style={{ marginBottom: "var(--fabric-space-8)" }}>
          <div style={{ color: "var(--fabric-gray-200)", fontWeight: 600 }}>
            {user.full_name}
          </div>
          <div
            style={{
              color: "var(--fabric-gray-400)",
              fontSize: "var(--fabric-text-sm)",
            }}
          >
            {user.role_code} · {user.department_code || "—"}
          </div>
        </div>

        <nav
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "var(--fabric-space-3)",
          }}
        >
          <Link href="/dashboard" style={{ color: "var(--fabric-gray-100)" }}>
            Overview
          </Link>
          <Link href="/dashboard" style={{ color: "var(--fabric-gray-500)" }}>
            Profile (Phase 14.8)
          </Link>
          <Link href="/dashboard" style={{ color: "var(--fabric-gray-500)" }}>
            Staff (Phase 14.9)
          </Link>
          <Link href="/dashboard" style={{ color: "var(--fabric-gray-500)" }}>
            Departments (Phase 14.9)
          </Link>
          <Link href="/dashboard" style={{ color: "var(--fabric-gray-500)" }}>
            Content (Phase 15)
          </Link>
          <Link href="/dashboard" style={{ color: "var(--fabric-gray-500)" }}>
            Inbox (Phase 16)
          </Link>
          <Link href="/dashboard" style={{ color: "var(--fabric-gray-500)" }}>
            Audit (Phase 14.10)
          </Link>
        </nav>

        <div style={{ marginTop: "auto", paddingTop: "var(--fabric-space-8)" }}>
          <button
            onClick={logout}
            style={{
              background: "transparent",
              color: "var(--fabric-orange-500)",
              border: "1px solid var(--fabric-gray-700)",
              padding: "var(--fabric-space-2) var(--fabric-space-4)",
              borderRadius: "var(--fabric-radius)",
              fontSize: "var(--fabric-text-sm)",
              cursor: "pointer",
              width: "100%",
            }}
          >
            Sign out
          </button>
        </div>
      </aside>
      <main className="fabric-shell__main">
        <h1
          style={{
            fontSize: "var(--fabric-text-3xl)",
            marginBottom: "var(--fabric-space-2)",
          }}
        >
          Welcome, {user.firstname}
        </h1>
        <p
          style={{
            color: "var(--fabric-gray-600)",
            marginBottom: "var(--fabric-space-8)",
          }}
        >
          Position: {user.position_code || "—"} · Role: {user.role_code}
        </p>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
            gap: "var(--fabric-space-4)",
          }}
        >
          <div className="fabric-card">
            <h3
              style={{
                color: "var(--fabric-green-600)",
                marginBottom: "var(--fabric-space-2)",
              }}
            >
              Active staff
            </h3>
            <p style={{ fontSize: "var(--fabric-text-3xl)", fontWeight: 700 }}>
              1
            </p>
          </div>
          <div className="fabric-card">
            <h3
              style={{
                color: "var(--fabric-orange-500)",
                marginBottom: "var(--fabric-space-2)",
              }}
            >
              Departments
            </h3>
            <p style={{ fontSize: "var(--fabric-text-3xl)", fontWeight: 700 }}>
              7
            </p>
          </div>
          <div className="fabric-card">
            <h3
              style={{
                color: "var(--fabric-green-600)",
                marginBottom: "var(--fabric-space-2)",
              }}
            >
              Roles
            </h3>
            <p style={{ fontSize: "var(--fabric-text-3xl)", fontWeight: 700 }}>
              12
            </p>
          </div>
          <div className="fabric-card">
            <h3
              style={{
                color: "var(--fabric-orange-500)",
                marginBottom: "var(--fabric-space-2)",
              }}
            >
              Positions
            </h3>
            <p style={{ fontSize: "var(--fabric-text-3xl)", fontWeight: 700 }}>
              65
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
