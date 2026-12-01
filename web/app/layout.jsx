import "@/styles/global.css";
import "@/styles/forms.css";
import "@/styles/auth.css";
import "@/styles/shell.css";
import "@/styles/page.css";
import "@/styles/profile.css";
import "@/styles/tables.css";
import "@/styles/content.css";
import "@/styles/ui.css";
import "@/styles/responsive.css";
import "@/styles/forms-polish.css";

import { AuthProvider } from "@/lib/auth/context";
import { inter } from "./fonts";

export const metadata = {
  title: { default: "PSF Accounts", template: "%s | PSF Accounts" },
  description: "Staff portal of the Private Sector Federation of Rwanda",
  robots: { index: false, follow: false },
  icons: { icon: "/logo/logo-icon.png", shortcut: "/logo/logo-icon.png", apple: "/logo/logo-icon.png" },
};

export const viewport = { width: "device-width", initialScale: 1, themeColor: "#0e5128" };

const THEME = `try{var t=localStorage.getItem("psf-theme");if(!t)t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";document.documentElement.dataset.theme=t}catch(e){}`;

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={inter.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME }} />
      </head>
      <body>
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
