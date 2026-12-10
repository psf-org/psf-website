"use client";
// Step 15 (GUIDE-025): light, PSF-branded sign-in (logo, green/orange, same fields and flow as before).
import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/lib/auth/context";

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const { login } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const data = await login(email, password);
      const next = params.get("next") || "/dashboard";
      router.push(data.requires_password_change ? "/login/change-password" : next);
    } catch (err) {
      if (err.status === 423) setError(err.body?.detail || "Account locked. Try again later.");
      else if (err.status === 401) setError("Invalid e-mail or password.");
      else if (err.status === 403) setError(err.body?.detail || "Account is not active.");
      else setError("Could not sign in. Please try again.");
      setSubmitting(false);
    }
  }

  return (
    <main className="psf-auth psf-login">
      <div className="psf-login__band" aria-hidden="true" />
      <div className="psf-auth__shell">
        <div className="psf-login__card">
          <div className="psf-login__brand">
            <img loading="lazy" decoding="async" src="/logo/logo-icon.png" alt="PSF" className="psf-login__logo" />
            <div>
              <div className="psf-login__org">Private Sector Federation</div>
              <div className="psf-login__app">Staff Accounts</div>
            </div>
          </div>
          <h1 className="psf-login__title">Sign in</h1>
          <p className="psf-login__lead">Use your PSF e-mail and password.</p>
          {error && <div className="psf-auth__alert psf-auth__alert--error" role="alert">{error}</div>}
          <form onSubmit={handleSubmit} noValidate>
            <label htmlFor="email" className="psf-login__label">E-mail</label>
            <input id="email" type="email" className="psf-login__input" value={email}
              onChange={(e) => setEmail(e.target.value)} required autoComplete="email" autoFocus
              placeholder="name@psf.org.rw" />
            <label htmlFor="password" className="psf-login__label">Password</label>
            <div className="psf-login__pw">
              <input id="password" type={show ? "text" : "password"} className="psf-login__input" value={password}
                onChange={(e) => setPassword(e.target.value)} required autoComplete="current-password" />
              <button type="button" className="psf-login__eye" onClick={() => setShow((s) => !s)}
                aria-label={show ? "Hide password" : "Show password"}>{show ? "Hide" : "Show"}</button>
            </div>
            <button type="submit" className="psf-login__submit" disabled={submitting || !email || !password}>
              {submitting ? "Signing in…" : "Sign in"}
            </button>
          </form>
        </div>
        <p className="psf-login__foot">Staff portal · access restricted to PSF employees · <a href="https://psf.org.rw">psf.org.rw</a></p>
      </div>
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<main className="psf-auth psf-login" />}>
      <LoginForm />
    </Suspense>
  );
}
