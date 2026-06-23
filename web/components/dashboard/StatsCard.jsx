"use client";

export default function StatsCard({ label, value, accent = "green", hint }) {
  const accentClass = `psf-stat--${accent}`;
  return (
    <div className={`psf-stat ${accentClass}`}>
      <div className="psf-stat__label">{label}</div>
      <div className="psf-stat__value">{value ?? "—"}</div>
      {hint && <div className="psf-stat__hint">{hint}</div>}
    </div>
  );
}
