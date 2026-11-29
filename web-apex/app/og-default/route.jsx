import { ImageResponse } from "next/og";

// Branded preview image (1200×630) used when a shared page has no cover photo.
export const dynamic = "force-static";

const BAND =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    "<svg xmlns='http://www.w3.org/2000/svg' width='88' height='44'><path d='M0 44 44 0l44 44z' fill='#ee7f24'/><path d='M18 44 44 18l26 26z' fill='#fff'/><path d='M32 44 44 32l12 12z' fill='#161d19'/></svg>",
  );

export function GET() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: "#0e5128", color: "#fff", position: "relative" }}>
        <div style={{ display: "flex", flexDirection: "column", padding: "80px 90px", flex: 1 }}>
          <div style={{ fontSize: 34, color: "#f6b77a", fontWeight: 700 }}>psf.org.rw</div>
          <div style={{ fontSize: 76, fontWeight: 800, lineHeight: 1.05, marginTop: 28, maxWidth: 980 }}>Private Sector Federation</div>
          <div style={{ fontSize: 36, marginTop: 24, color: "#d8eadf", maxWidth: 940 }}>Representing and advocating for Rwanda's business community since 1999</div>
        </div>
        <div style={{ height: 44, width: "100%", backgroundImage: `url("${BAND}")`, backgroundRepeat: "repeat-x", backgroundSize: "88px 44px" }} />
      </div>
    ),
    { width: 1200, height: 630 },
  );
}
