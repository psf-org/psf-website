"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/lib/auth/context";

export default function LoginPage() {
  const router = useRouter();
  const params = useSearchParams();
  const { login } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const data = await login(email, password);

      if (data.requires_otp) {
        sessionStorage.setItem("psf_otp_ticket", data.ticket);
        sessionStorage.setItem("psf_otp_destination", data.masked_destination);
        router.push("/login/otp");
        return;
      }

      const next = params.get("next") || "/dashboard";
      if (data.requires_password_change) {
        router.push("/login/change-password");
      } else {
        router.push(next);
      }
    } catch (err) {
      if (err.status === 423) {
        setError(err.body?.detail || "Account locked. Try again later.");
      } else if (err.status === 401) {
        setError("Invalid credentials.");
      } else if (err.status === 403) {
        setError(err.body?.detail || "Account is not active.");
      } else {
        setError("Could not sign in. Please try again.");
      }
      setSubmitting(false);
    }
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
            <h1 className="psf-auth__title">Sign in</h1>
            <p className="psf-auth__lead">Use your PSF email and password.</p>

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
                <label htmlFor="email" className="fabric-label">
                  Email address
                </label>
                <input
                  id="email"
                  type="email"
                  className="fabric-input"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  autoComplete="email"
                  autoFocus
                />
              </div>

              <div className="fabric-form__field">
                <label htmlFor="password" className="fabric-label">
                  Password
                </label>
                <input
                  id="password"
                  type="password"
                  className="fabric-input"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  autoComplete="current-password"
                />
              </div>

              <button
                type="submit"
                className="psf-auth__submit"
                disabled={submitting || !email || !password}
              >
                {submitting ? "Signing in…" : "Sign in"}
              </button>
            </form>
          </div>
        </div>
        <p className="psf-auth__footer">
          Private staff portal. Access restricted to PSF employees.
        </p>
      </div>
    </main>
  );
}
