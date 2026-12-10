const API = (process.env.API_INTERNAL_URL || "http://127.0.0.1:8000").replace(/\/$/, "");

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  eslint: { ignoreDuringBuilds: true },
  images: {
    // GUIDE-030: keep each resized picture 30 days (default 60 s made the server resize the same photo again and again)
    minimumCacheTTL: 2592000,
    remotePatterns: [
      { protocol: "https", hostname: "psf.org.rw" },
      { protocol: "https", hostname: "accounts.psf.org.rw" },
    ],
  },
  async rewrites() {
    return [
      { source: "/api/v1/:path*", destination: `${API}/api/v1/:path*` },
      { source: "/uploads/:path*", destination: `${API}/uploads/:path*` },
    ];
  },
};

export default nextConfig;
