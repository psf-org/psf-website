const API = (process.env.API_INTERNAL_URL || "http://127.0.0.1:8000").replace(/\/$/, "");

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  eslint: { ignoreDuringBuilds: true },
  // GUIDE-029: big newsletter PDFs go through the /api proxy on the laptop (the server sends /api straight to the API)
  // GUIDE-031-Fix2: highlight videos up to 250 MB from a phone
  experimental: { middlewareClientMaxBodySize: 260 * 1024 * 1024 },
  async rewrites() {
    return [
      { source: "/api/v1/:path*", destination: `${API}/api/v1/:path*` },
      { source: "/uploads/:path*", destination: `${API}/uploads/:path*` },
    ];
  },
};

export default nextConfig;
