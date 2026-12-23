"use client";
import { useEffect, useState } from "react";

// GUIDE-031-Fix2: "Starts in 3 d 04 h 12 min" on the event page; switches itself to "Happening now".
const pad = (n) => String(n).padStart(2, "0");
export default function Countdown({ to, liveLabel = "Happening now" }) {
  const target = new Date(to).getTime();
  const [now, setNow] = useState(null);
  useEffect(() => { setNow(Date.now()); const id = setInterval(() => setNow(Date.now()), 30000); return () => clearInterval(id); }, []);
  if (now === null || Number.isNaN(target)) return null;
  const ms = target - now;
  if (ms <= 0) return <span className="evh-count evh-count--live"><i /> {liveLabel}</span>;
  const d = Math.floor(ms / 864e5), h = Math.floor((ms % 864e5) / 36e5), m = Math.floor((ms % 36e5) / 6e4);
  return (
    <span className="evh-count" aria-label={`Starts in ${d} days ${h} hours ${m} minutes`}>
      <b>{d}</b><small>d</small><b>{pad(h)}</b><small>h</small><b>{pad(m)}</b><small>min</small>
    </span>
  );
}
