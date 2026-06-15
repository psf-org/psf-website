import Link from "next/link";

export const metadata = { title: "Sign in — PSF Accounts" };

export default function LoginPage() {
  return (
    <main className="fabric-hero">
      <div className="fabric-hero__inner">
        <div className="fabric-card fabric-card--featured">
          <h1 className="fabric-card__title">PSF Accounts</h1>
          <p className="fabric-card__subtitle">Sign in to continue</p>
          <p
            className="fabric-card__body"
            style={{ marginBottom: "var(--fabric-space-6)" }}
          >
            Login UI lands in Phase 14.5. For now this is a scaffold confirming
            routing and styles work.
          </p>
          <div style={{ display: "flex", gap: "var(--fabric-space-3)" }}>
            <Link
              href="/dashboard"
              className="fabric-button fabric-button--primary"
            >
              Preview dashboard
            </Link>
            <a
              href="https://psf.org.rw"
              className="fabric-button fabric-button--ghost"
            >
              Back to psf.org.rw
            </a>
          </div>
        </div>
      </div>
    </main>
  );
}
