"use client";

import { useEffect, useState } from "react";

export default function AnnouncementBar() {
  const [data, setData] = useState(null);
  const [days, setDays] = useState(null);

  useEffect(() => {
    fetch("/api/v1/public/announcements/active")
      .then((r) => (r.status === 204 ? null : r.json()))
      .then(setData)
      .catch(() => setData(null));
  }, []);

  useEffect(() => {
    if (!data?.countdown_target_at) return;
    function tick() {
      const diff = new Date(data.countdown_target_at) - new Date();
      setDays(Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24))));
    }
    tick();
    const id = setInterval(tick, 60_000); // recompute every minute
    return () => clearInterval(id);
  }, [data]);

  if (!data) return null;

  const ctaProps = data.cta_url
    ? {
        href: data.cta_url,
        ...(data.cta_open_in_new_tab
          ? { target: "_blank", rel: "noopener noreferrer" }
          : {}),
      }
    : null;

  const compact = data.layout_variant === "compact_3zone";

  return (
    <div
      style={{
        background: data.background_color,
        color: data.text_color,
        minHeight: compact ? 56 : 40,
      }}
    >
      <div
        style={{
          maxWidth: 1280,
          margin: "0 auto",
          padding: "8px 24px",
          display: compact ? "grid" : "flex",
          gridTemplateColumns: compact ? "auto 1fr auto 1fr auto" : undefined,
          alignItems: "center",
          gap: 16,
          justifyContent: compact ? undefined : "space-between",
        }}
      >
        {data.icon_image_path ? (
          <img
            src={data.icon_image_path}
            alt=""
            style={{
              width: compact ? 32 : 24,
              height: compact ? 32 : 24,
              objectFit: "contain",
            }}
          />
        ) : null}

        {compact ? (
          <>
            <div>
              <div style={{ fontStyle: "italic", fontSize: "1em" }}>
                {data.title_en}
              </div>
              <div
                style={{
                  fontSize: "0.65em",
                  letterSpacing: "0.1em",
                  opacity: 0.85,
                }}
              >
                {data.subtitle_en}
              </div>
            </div>
            {days !== null && (
              <div style={{ textAlign: "center" }}>
                <div
                  style={{
                    fontSize: "1.5em",
                    fontWeight: 700,
                    color: data.accent_color,
                    lineHeight: 1,
                  }}
                >
                  {days}
                </div>
                <div
                  style={{
                    fontSize: "0.6em",
                    letterSpacing: "0.15em",
                    opacity: 0.85,
                  }}
                >
                  {data.countdown_label_en}
                </div>
              </div>
            )}
            <div
              style={{
                fontStyle: "italic",
                fontSize: "0.85em",
                opacity: 0.9,
                textAlign: "right",
              }}
            >
              {data.tagline_en}
            </div>
            {ctaProps && (
              <a
                {...ctaProps}
                style={{
                  background: data.accent_color,
                  color: data.text_color,
                  padding: "4px 12px",
                  borderRadius: 999,
                  fontSize: "0.75em",
                  fontWeight: 600,
                  textDecoration: "none",
                }}
              >
                {data.cta_label_en} →
              </a>
            )}
          </>
        ) : (
          <>
            <div style={{ fontWeight: 600, fontSize: "0.9em" }}>
              {data.title_en}
              {data.subtitle_en && <> · {data.subtitle_en}</>}
              {days !== null && (
                <>
                  {" "}
                  — {days} {data.countdown_label_en.toLowerCase()}
                </>
              )}
            </div>
            {ctaProps && (
              <a
                {...ctaProps}
                style={{
                  background: data.accent_color,
                  color: data.text_color,
                  padding: "4px 14px",
                  borderRadius: 999,
                  fontSize: "0.85em",
                  fontWeight: 600,
                  textDecoration: "none",
                }}
              >
                {data.cta_label_en} →
              </a>
            )}
          </>
        )}
      </div>
    </div>
  );
}
