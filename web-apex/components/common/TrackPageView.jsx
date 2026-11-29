"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

const ENDPOINT = "/api/v1/public/views";

function send(payload) {
  const body = JSON.stringify(payload);
  try {
    if (navigator.sendBeacon?.(ENDPOINT, new Blob([body], { type: "application/json" }))) return;
  } catch {}
  fetch(ENDPOINT, { method: "POST", headers: { "Content-Type": "application/json" }, body, keepalive: true }).catch(() => {});
}

export default function TrackPageView() {
  const pathname = usePathname();
  const last = useRef("");

  useEffect(() => {
    if (!pathname || last.current === pathname) return;
    last.current = pathname;
    const fire = () => {
      if (document.visibilityState === "prerender") return;
      send({ path: pathname, referrer: document.referrer || null, language: document.documentElement.lang || null });
    };
    if (document.visibilityState === "visible") fire();
    else {
      const onVisible = () => {
        if (document.visibilityState === "visible") {
          document.removeEventListener("visibilitychange", onVisible);
          fire();
        }
      };
      document.addEventListener("visibilitychange", onVisible);
      return () => document.removeEventListener("visibilitychange", onVisible);
    }
  }, [pathname]);

  return null;
}
