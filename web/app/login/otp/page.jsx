"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth/context";
import * as authApi from "@/lib/auth/api";

export default function OtpPage() {
  const router = useRouter();
  const { verifyOtp } = useAuth();
  const [code, setCode] = useState("");
  const [ticket, setTicket] = useState("");
  const [destination, setDestination] = useState("");
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [resendNotice, setResendNotice] = useState(null);

  useEffect(() => {
    const t = sessionStorage.getItem("psf_otp_ticket");
    const d = sessionStorage.getItem("psf_otp_destination");
    if (!t) {
      router.push("/login");
      return;
    }
    setTicket(t);
    setDestination(d || "");
  }, [router]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const i = setInterval(
      () => setResendCooldown((c) => Math.max(0, c - 1)),
      1000,
    );
    return () => clearInterval(i);
  }, [resendCooldown]);

  const submit = useCallback(
    async (codeValue) => {
      if (!ticket || codeValue.length < 6) return;
      setSubmitting(true);
      setError(null);
      try {
        const data = await verifyOtp(ticket, codeValue);
        sessionStorage.removeItem("psf_otp_ticket");
        sessionStorage.removeItem("psf_otp_destination");
        if (data.requires_password_change) {
          router.push("/login/change-password");
        } else {
          router.push("/dashboard");
        }
      } catch (err) {
        setError(err.body?.detail || "Could not verify. Please try again.");
        setCode("");
        setSubmitting(false);
      }
    },
    [ticket, verifyOtp, router],
  );

  function handleCodeChange(e) {
    const v = e.target.value.replace(/\D/g, "").slice(0, 6);
    setCode(v);
    if (v.length === 6) submit(v);
  }

  async function handleResend() {
    if (resendCooldown > 0 || !ticket) return;
    setResendNotice(null);
    setError(null);
    try {
      const data = await authApi.otpResend(ticket);
      sessionStorage.setItem("psf_otp_ticket", data.ticket);
      setTicket(data.ticket);
      setResendCooldown(60);
      setResendNotice("A new code was sent.");
    } catch (err) {
      setError(err.body?.detail || "Could not resend code.");
    }
  }

  function handleSubmit(e) {
    e.preventDefault();
    submit(code);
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
            <h1 className="psf-auth__title">Verify your identity</h1>
            <p className="psf-auth__lead">
              We sent a 6-digit code to {destination || "your registered phone"}
              .
            </p>

            {error && (
              <div
                className="psf-auth__alert psf-auth__alert--error"
                role="alert"
              >
                {error}
              </div>
            )}
            {resendNotice && (
              <div
                className="psf-auth__alert psf-auth__alert--info"
                role="status"
              >
                {resendNotice}
              </div>
            )}

            <form onSubmit={handleSubmit} noValidate>
              <div className="fabric-form__field">
                <label htmlFor="otp" className="fabric-label">
                  Verification code
                </label>
                <input
                  id="otp"
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  className="fabric-input"
                  value={code}
                  onChange={handleCodeChange}
                  required
                  autoFocus
                  maxLength={6}
                  style={{
                    fontSize: "1.75rem",
                    textAlign: "center",
                    letterSpacing: "0.5em",
                    fontFamily: "var(--fabric-font-mono)",
                  }}
                />
              </div>

              <button
                type="submit"
                className="psf-auth__submit"
                disabled={submitting || code.length !== 6}
              >
                {submitting ? "Verifying…" : "Verify and continue"}
              </button>
            </form>

            <p className="psf-auth__footer">
              Didn't receive the code?{" "}
              <button
                type="button"
                onClick={handleResend}
                disabled={resendCooldown > 0}
                style={{
                  background: "none",
                  border: "none",
                  color:
                    resendCooldown > 0
                      ? "var(--fabric-gray-400)"
                      : "var(--fabric-green-600)",
                  cursor: resendCooldown > 0 ? "not-allowed" : "pointer",
                  fontWeight: 600,
                  padding: 0,
                  fontSize: "inherit",
                }}
              >
                {resendCooldown > 0
                  ? `Resend in ${resendCooldown}s`
                  : "Resend code"}
              </button>
            </p>
          </div>
        </div>
      </div>
    </main>
  );
}
