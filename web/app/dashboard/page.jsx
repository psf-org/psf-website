import Link from "next/link";

export const metadata = { title: "Dashboard — PSF Accounts" };

export default function DashboardPage() {
  return (
    <div className="fabric-shell">
      <aside className="fabric-shell__sidebar">
        <div className="fabric-shell__brand">PSF Accounts</div>
        <nav
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "var(--fabric-space-3)",
          }}
        >
          <Link href="/dashboard" style={{ color: "var(--fabric-gray-200)" }}>
            Overview
          </Link>
          <Link href="/dashboard" style={{ color: "var(--fabric-gray-400)" }}>
            Profile (soon)
          </Link>
          <Link href="/dashboard" style={{ color: "var(--fabric-gray-400)" }}>
            Staff (soon)
          </Link>
          <Link href="/dashboard" style={{ color: "var(--fabric-gray-400)" }}>
            Departments (soon)
          </Link>
          <Link href="/dashboard" style={{ color: "var(--fabric-gray-400)" }}>
            Audit (soon)
          </Link>
        </nav>
        <div style={{ marginTop: "auto", paddingTop: "var(--fabric-space-8)" }}>
          <Link
            href="/login"
            style={{
              color: "var(--fabric-orange-500)",
              fontSize: "var(--fabric-text-sm)",
            }}
          >
            Sign out
          </Link>
        </div>
      </aside>
      <main className="fabric-shell__main">
        <h1
          style={{
            fontSize: "var(--fabric-text-3xl)",
            marginBottom: "var(--fabric-space-2)",
          }}
        >
          Dashboard
        </h1>
        <p
          style={{
            color: "var(--fabric-gray-600)",
            marginBottom: "var(--fabric-space-8)",
          }}
        >
          Authenticated UI lands in Phase 14.6+. This is a layout preview.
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
              —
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
