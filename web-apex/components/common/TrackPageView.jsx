"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

function getOrCreateSessionId() {
  if (typeof window === "undefined") return "";
  try {
    let id = sessionStorage.getItem("psf_anon_sid");
    if (!id) {
      id =
        crypto.randomUUID?.() ||
        `${Date.now()}-${Math.random().toString(36).slice(2)}`;
      sessionStorage.setItem("psf_anon_sid", id);
    }
    return id;
  } catch {
    // sessionStorage may be blocked (privacy mode) — fall back to ephemeral ID
    return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  }
}

export default function TrackPageView() {
  const pathname = usePathname();
  const lastSent = useRef("");

  useEffect(() => {
    if (!pathname) return;
    if (lastSent.current === pathname) return;
    lastSent.current = pathname;

    const sid = getOrCreateSessionId();
    const referrer = typeof document !== "undefined" ? document.referrer : null;
    const lang =
      (typeof document !== "undefined" && document.documentElement.lang) ||
      null;
    const base = process.env.NEXT_PUBLIC_API_BASE || "";

    // Fire-and-forget beacon — no await, no error UI, no user impact
    fetch(`${base}/api/v1/public/views`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        path: pathname,
        session_id: sid,
        referrer: referrer || null,
        language: lang,
      }),
      keepalive: true,
    }).catch(() => {
      /* silently ignore */
    });
  }, [pathname]);

  return null;
}
