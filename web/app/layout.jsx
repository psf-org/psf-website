import "@/styles/global.css";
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
