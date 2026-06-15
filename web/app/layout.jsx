import "@/styles/global.css";

export const metadata = {
  title: "PSF Accounts",
  description:
    "Central employee account portal for the Private Sector Federation of Rwanda",
  robots: "noindex, nofollow",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
