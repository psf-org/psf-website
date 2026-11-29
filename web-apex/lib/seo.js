import { SITE } from "@/config/site";

const usable = (p) => typeof p === "string" && p.length > 1 && (p.startsWith("/") || /^https?:\/\//.test(p)) && !p.includes(" ");
const clip = (t, n = 200) => (t && t.length > n ? `${t.slice(0, n - 1).trimEnd()}…` : t || undefined);

/**
 * Metadata for a shareable page: title, description and the cover photo shown when the link is shared
 * (WhatsApp, Facebook, LinkedIn, X). Without a photo, the branded /og-default image is used.
 */
export function shareMeta({ title, description, image, path, type = "website" }) {
  const img = usable(image) ? image : "/og-default";
  const desc = clip(description);
  return {
    title,
    description: desc,
    alternates: path ? { canonical: path } : undefined,
    openGraph: {
      type,
      siteName: SITE.name,
      title,
      description: desc,
      url: path,
      images: [{ url: img, width: 1200, height: 630, alt: title }],
    },
    twitter: { card: "summary_large_image", title, description: desc, images: [img] },
  };
}
