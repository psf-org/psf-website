import localFont from "next/font/local";

export const inter = localFont({
  src: [
    { path: "./fonts/inter-latin-wght-normal.woff2", weight: "100 900", style: "normal" },
    { path: "./fonts/inter-latin-ext-wght-normal.woff2", weight: "100 900", style: "normal" },
  ],
  variable: "--font-inter",
  display: "swap",
  fallback: ["system-ui", "Segoe UI", "Roboto", "sans-serif"],
});

export const display = localFont({
  src: [{ path: "./fonts/bricolage-grotesque-latin-700-normal.woff2", weight: "700", style: "normal" }],
  variable: "--font-display-face",
  display: "swap",
  fallback: ["Inter", "system-ui", "sans-serif"],
});
