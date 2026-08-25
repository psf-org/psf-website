import { I18nProvider } from "@/lib/i18n-context";
import SiteFrame from "@/components/layout/SiteFrame";
import { SITE } from "@/config/site";
import "./globals.css";

export const metadata = {
  metadataBase: new URL(SITE.url),
  title: {
    default: `${SITE.name} — ${SITE.tagline}`,
    template: `%s | ${SITE.shortName}`,
  },
  description: SITE.description,
  applicationName: SITE.name,
  authors: [{ name: SITE.name, url: SITE.url }],
  icons: {
    icon: [{ url: "/logo/logo-icon.png", type: "image/png" }],
    shortcut: ["/logo/logo-icon.png"],
    apple: [{ url: "/logo/logo-icon.png" }],
  },
  openGraph: {
    type: "website",
    siteName: SITE.name,
    title: SITE.name,
    description: SITE.description,
    url: SITE.url,
    locale: "en_US",
    images: [{ url: "/logo/logo-icon.png" }],
  },
  twitter: {
    card: "summary_large_image",
    site: "@PSF_Rwanda",
    images: ["/logo/logo-icon.png"],
  },
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#047857",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        <I18nProvider>
          <a href="#main-content" className="skip-link">
            Skip to content
          </a>
          <SiteFrame>{children}</SiteFrame>
        </I18nProvider>
      </body>
    </html>
  );
}
