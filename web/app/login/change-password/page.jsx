"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth/context";

function scorePassword(pwd) {
  if (!pwd) return { score: 0, label: "" };
  let score = 0;
  if (pwd.length >= 8) score++;
  if (pwd.length >= 12) score++;
  if (/[A-Z]/.test(pwd) && /[a-z]/.test(pwd)) score++;
  if (/\d/.test(pwd)) score++;
  if (/[^A-Za-z0-9]/.test(pwd)) score++;
  const labels = ["Too short", "Weak", "Fair", "Good", "Strong", "Strong"];
  return { score, label: labels[score] || "Strong" };
}

export default function ChangePasswordPage() {
  const router = useRouter();
  const { user, isLoading, changePassword } = useAuth();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isLoading && !user) router.push("/login");
  }, [isLoading, user, router]);

  const strength = scorePassword(next);
  const colors = [
    "#ef4444",
    "#f97316",
    "#eab308",
    "#84cc16",
    "#10b981",
    "#10b981",
  ];

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);
    if (next.length < 12) {
      setError("New password must be at least 12 characters.");
      return;
    }
    if (!/[A-Za-z]/.test(next) || !/\d/.test(next)) {
      setError("New password must include both letters and digits.");
      return;
    }
    if (next !== confirm) {
      setError("Passwords do not match.");
      return;
    }
    if (next === current) {
      setError("New password must differ from current.");
      return;
    }

    setSubmitting(true);
    try {
      await changePassword(current, next);
      router.push("/dashboard");
    } catch (err) {
      setError(err.body?.detail || "Could not change password.");
      setSubmitting(false);
    }
  }

  if (isLoading) {
    return (
      <main className="psf-auth">
        <div>Loading…</div>
      </main>
    );
  }

  return (
    <main className="psf-auth">
      <div className="psf-auth__shell">
        <div className="psf-auth__card">
          <div className="psf-auth__stripe" />
          <div className="psf-auth__inner">
            <div className="psf-auth__brand">
              <span className="psf-auth__brand-mark">PSF</span>
              <span className="psf-auth__brand-sub">Accounts</span>
            </div>
            <h1 className="psf-auth__title">Set a new password</h1>
            <p className="psf-auth__lead">
              Welcome, {user?.firstname}. Choose a password before continuing.
            </p>

            {error && (
              <div
                className="psf-auth__alert psf-auth__alert--error"
                role="alert"
              >
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} noValidate>
              <div className="fabric-form__field">
                <label htmlFor="current" className="fabric-label">
                  Current password
                </label>
                <input
                  id="current"
                  type="password"
                  className="fabric-input"
                  value={current}
                  onChange={(e) => setCurrent(e.target.value)}
                  required
                  autoComplete="current-password"
                />
              </div>

              <div className="fabric-form__field">
                <label htmlFor="newpwd" className="fabric-label">
                  New password
                </label>
                <input
                  id="newpwd"
                  type="password"
                  className="fabric-input"
                  value={next}
                  onChange={(e) => setNext(e.target.value)}
                  required
                  autoComplete="new-password"
                  minLength={12}
                />
                <div className="psf-auth__strength">
                  <div
                    className="psf-auth__strength-bar"
                    style={{
                      width: `${(strength.score / 5) * 100}%`,
                      background: colors[strength.score] || colors[0],
                    }}
                  />
                </div>
                <div className="psf-auth__strength-label">
                  {next
                    ? strength.label
                    : "Min 12 characters, with letters and digits"}
                </div>
              </div>

              <div className="fabric-form__field">
                <label htmlFor="confirm" className="fabric-label">
                  Confirm new password
                </label>
                <input
                  id="confirm"
                  type="password"
                  className="fabric-input"
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  required
                  autoComplete="new-password"
                />
              </div>

              <button
                type="submit"
                className="psf-auth__submit"
                disabled={submitting || !current || !next || !confirm}
              >
                {submitting ? "Saving…" : "Update password and continue"}
              </button>
            </form>
          </div>
        </div>
      </div>
    </main>
  );
}
