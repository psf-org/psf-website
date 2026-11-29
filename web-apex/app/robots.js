import { SITE } from "@/config/site";

export default function robots() {
  const base = SITE.url || "https://psf.org.rw";
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/api/", "/_next/", "/admin/", "/trade-missions/invite/", "/verify/"],
      },
    ],
    sitemap: `${base}/sitemap.xml`,
    host: base,
  };
}
