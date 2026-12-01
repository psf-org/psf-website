"use client";
// Set your password from the SMS/WhatsApp link (GUIDE-022). No sign-in needed; the link works once.
// The form tells the browser this is the account's new password (username + new-password), so Chrome, Edge,
// Safari or the phone can offer to save it and fill it in next time.
import { use, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth/context";

function strength(p) {
  let s = 0;
  if (p.length >= 12) s++;
  if (p.length >= 16) s++;
  if (/[a-z]/.test(p) && /[A-Z]/.test(p)) s++;
  if (/\d/.test(p)) s++;
  if (/[^A-Za-z0-9]/.test(p)) s++;
  return Math.min(s, 4);
}
const LABEL = ["Too short", "Weak", "Fair", "Good", "Strong"];

export default function SetupPage({ params }) {
  const { token } = use(params);
  const router = useRouter();
  const { login } = useAuth();
  const [info, setInfo] = useState(null);
  const [err, setErr] = useState(null);
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    fetch(`/api/v1/auth/setup/${encodeURIComponent(token)}`)
      .then(async (r) => { const d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d.detail || "This link is not valid"); return d; })
      .then(setInfo).catch((e) => setErr(e.message));
  }, [token]);

  const s = strength(pw);
  const ok = pw.length >= 12 && /[A-Za-z]/.test(pw) && /\d/.test(pw) && pw === pw2;

  async function submit(e) {
    e.preventDefault();
    if (!ok) return;
    setBusy(true); setErr(null);
    try {
      const r = await fetch(`/api/v1/auth/setup/${encodeURIComponent(token)}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password: pw }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(Array.isArray(d.detail) ? d.detail.map((x) => x.msg.replace(/^Value error, /, "")).join("; ") : d.detail || "Could not save");
      setDone(true);
      try { await login(info.email, pw); router.push("/dashboard"); } catch { /* sign in by hand */ }
    } catch (x) { setErr(x.message); setBusy(false); }
  }

  return (
    <main className="psf-auth">
      <div className="psf-auth__shell">
        <div className="psf-auth__card">
          <div className="psf-auth__stripe" />
          <div className="psf-auth__inner">
            <div className="psf-auth__brand"><span className="psf-auth__brand-mark">PSF</span><span className="psf-auth__brand-sub">Accounts</span></div>
            {!info && !err && <p className="psf-auth__lead">Checking your link…</p>}
            {err && !info && (
              <>
                <h1 className="psf-auth__title">Link not usable</h1>
                <div className="psf-auth__alert psf-auth__alert--error" role="alert">{err}</div>
                <p className="psf-auth__lead"><Link href="/login">Sign in</Link> · <Link href="/guide">Staff guide</Link></p>
              </>
            )}
            {info && (done ? (
              <>
                <h1 className="psf-auth__title">Password saved</h1>
                <p className="psf-auth__lead">Signing you in… If nothing happens, <Link href="/login">sign in</Link> with {info.email}.</p>
              </>
            ) : (
              <>
                <h1 className="psf-auth__title">Welcome, {info.first_name}</h1>
                <p className="psf-auth__lead">Choose your own password for <b>{info.email_masked}</b>. You will use it with your e-mail every time you sign in.</p>
                {err && <div className="psf-auth__alert psf-auth__alert--error" role="alert">{err}</div>}
                <form onSubmit={submit} noValidate>
                  <input type="email" name="username" autoComplete="username" value={info.email} readOnly hidden />
                  <div className="fabric-form__field">
                    <label htmlFor="pw" className="fabric-label">New password</label>
                    <input id="pw" type={show ? "text" : "password"} className="fabric-input" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" autoFocus minLength={12} />
                    <div style={{ display: "flex", gap: 4, marginTop: 8 }} aria-hidden="true">
                      {[0, 1, 2, 3].map((i) => <span key={i} style={{ flex: 1, height: 4, borderRadius: 4, background: i < s ? ["#dc2626", "#f59e0b", "#16a34a", "#15803d"][s - 1] : "var(--border)" }} />)}
                    </div>
                    <small style={{ color: "var(--text-3)" }}>{pw ? LABEL[s] : "At least 12 characters, with letters and a number. A short sentence is easy to remember."}</small>
                  </div>
                  <div className="fabric-form__field">
                    <label htmlFor="pw2" className="fabric-label">Type it again</label>
                    <input id="pw2" type={show ? "text" : "password"} className="fabric-input" value={pw2} onChange={(e) => setPw2(e.target.value)} autoComplete="new-password" />
                    {pw2 && pw !== pw2 && <small style={{ color: "#dc2626" }}>The two passwords differ</small>}
                  </div>
                  <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 13, marginBottom: 14 }}>
                    <input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} /> Show password
                  </label>
                  <button type="submit" className="psf-auth__submit" disabled={busy || !ok}>{busy ? "Saving…" : "Save my password"}</button>
                </form>
                <p className="psf-auth__lead" style={{ marginTop: 14, fontSize: 13 }}>When your browser offers to save the password, accept it on your own phone or computer only. New to the dashboard? Read the <Link href="/guide">staff guide</Link>.</p>
              </>
            ))}
          </div>
        </div>
        <p className="psf-auth__footer">Private staff portal. Access restricted to PSF employees.</p>
      </div>
    </main>
  );
}
