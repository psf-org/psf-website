"use client";
// GUIDE-023: shows when SMS do NOT really leave this server (laptop test mode, or InTouch credentials missing),
// so a campaign marked "completed" there is never mistaken for SMS that reached phones.
// GUIDE-025: "Send a test SMS" (the working "PSF test" flow) on every SMS page: one real SMS through InTouch to one
// number, also on the laptop. Campaigns still follow SMS_PROVIDER in api/.env.
import { useEffect, useState } from "react";
import { useApi } from "@/lib/api";

function TestSms({ api }) {
  const [open, setOpen] = useState(false);
  const [phone, setPhone] = useState("");
  const [text, setText] = useState("PSF test");
  const [res, setRes] = useState(null);
  const [busy, setBusy] = useState(false);
  async function send(e) {
    e.preventDefault();
    setBusy(true); setRes(null);
    try {
      const r = await api("/api/v1/admin/sms-status/test", { method: "POST", body: { phone, message: text } });
      setRes({ ok: r.ok, msg: `${r.to}: ${r.message}` });
    } catch (x) {
      setRes({ ok: false, msg: x.message || "Could not send." });
    } finally { setBusy(false); }
  }
  if (!open) {
    return <button type="button" className="fabric-button fabric-button--ghost" style={{ marginLeft: 8 }} onClick={() => setOpen(true)}>Send a test SMS</button>;
  }
  return (
    <form onSubmit={send} style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center", marginTop: 10 }}>
      <input className="fabric-input" style={{ width: 150 }} placeholder="07xxxxxxxx" value={phone} onChange={(e) => setPhone(e.target.value)} required />
      <input className="fabric-input" style={{ flex: "1 1 200px" }} value={text} maxLength={480} onChange={(e) => setText(e.target.value)} required />
      <button className="fabric-button" disabled={busy || !phone}>{busy ? "Sending…" : "Send 1 real SMS"}</button>
      {res && <span style={{ flexBasis: "100%", fontSize: 13, color: res.ok ? "var(--fabric-green-700, #0e5128)" : "#b42318" }}>{res.msg}</span>}
    </form>
  );
}

export default function SmsMode() {
  const api = useApi();
  const [s, setS] = useState(null);
  useEffect(() => { api("/api/v1/admin/sms-status").then(setS).catch(() => {}); }, [api]);
  if (!s) return null;
  if (s.paused) {
    // GUIDE-029: InTouch refused the password once: nothing is sent until the password is fixed or IT resumes
    const resume = async () => {
      if (!window.confirm("Only after InTouch confirmed the account is unblocked. Resume and allow ONE new try?")) return;
      try { await api("/api/v1/admin/sms-status/resume", { method: "POST" }); setS(await api("/api/v1/admin/sms-status")); }
      catch (x) { setS({ ...s, paused: x.message || s.paused }); }
    };
    return (
      <div className="psf-auth__alert psf-auth__alert--error" role="status" style={{ marginBottom: 16 }}>
        <b>SMS stopped (nothing is sent).</b> {s.paused}{" "}
        {s.can_resume && <button type="button" className="fabric-button fabric-button--ghost" onClick={resume}>Resume</button>}
      </div>
    );
  }
  if (s.live) {
    return <div style={{ marginBottom: 12, textAlign: "right" }}><TestSms api={api} /></div>;
  }
  return (
    <div className="psf-auth__alert psf-auth__alert--error" role="status" style={{ marginBottom: 16 }}>
      <b>Test mode: campaigns are not sent from here.</b> {s.note}{" "}
      {s.provider === "log" && <>To send campaigns from this computer, set <code>SMS_PROVIDER=intouch</code> in <code>api/.env</code> and restart.</>}
      {s.credentials && <> A single test SMS always goes out:</>}
      {s.credentials && <TestSms api={api} />}
    </div>
  );
}
