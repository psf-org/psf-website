import "@/styles/global.css";
import "@/styles/forms.css";
import "@/styles/auth.css";
import "@/styles/shell.css";
import "@/styles/page.css";
import "@/styles/profile.css";
import "@/styles/tables.css";
import "@/styles/responsive.css";
import "@/styles/content.css";

import { AuthProvider } from "@/lib/auth/context";

export const metadata = {
  title: "PSF Accounts",
  description:
    "Central employee account portal for the Private Sector Federation of Rwanda",
  robots: "noindex, nofollow",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
