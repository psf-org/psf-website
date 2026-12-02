"use client";
// GUIDE-023: shows when SMS do NOT really leave this server (laptop test mode, or InTouch credentials missing),
// so a campaign marked "completed" there is never mistaken for SMS that reached phones.
import { useEffect, useState } from "react";
import { useApi } from "@/lib/api";

export default function SmsMode() {
  const api = useApi();
  const [s, setS] = useState(null);
  useEffect(() => { api("/api/v1/admin/sms-status").then(setS).catch(() => {}); }, [api]);
  if (!s || s.live) return null;
  return (
    <div className="psf-auth__alert psf-auth__alert--error" role="status" style={{ marginBottom: 16 }}>
      <b>No SMS leave this server.</b> {s.note}
    </div>
  );
}
