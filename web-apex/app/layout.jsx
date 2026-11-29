import { I18nProvider } from "@/lib/i18n-context";
import SiteFrame from "@/components/layout/SiteFrame";
import { SITE } from "@/config/site";
import "./globals.css";
import { display, inter } from "./fonts";

export const metadata = {
  metadataBase: new URL(SITE?.url || "https://psf.org.rw"),
  title: {
    default: `${SITE?.name || "PSF Rwanda"} — ${SITE?.tagline || "Private Sector Federation"}`,
    template: `%s | ${SITE?.shortName || "PSF"}`,
  },
  description:
    SITE?.description ||
    "Private Sector Federation — the voice of Rwanda's private sector.",
  applicationName: SITE?.name || "PSF Rwanda",
  icons: {
    icon: "/logo/logo-icon.png",
    shortcut: "/logo/logo-icon.png",
    apple: "/logo/logo-icon.png",
  },
  openGraph: {
    type: "website",
    siteName: SITE?.name || "PSF Rwanda",
    images: [{ url: "/og-default", width: 1200, height: 630, alt: SITE?.name || "PSF Rwanda" }],
  },
  twitter: { card: "summary_large_image", images: ["/og-default"] },
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#1a7a3f",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${inter.variable} ${display.variable}`}>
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
