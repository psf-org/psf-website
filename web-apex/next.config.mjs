/** @type {import('next').NextConfig} */
const nextConfig = {
    reactStrictMode: true,

    // Disable barrel-optimization for known-problematic packages.
    // (We removed lucide-react entirely from Icon.jsx, but this is belt-and-suspenders.)
    experimental: {
        optimizePackageImports: [],
    },

    images: {
        remotePatterns: [
            { protocol: "https", hostname: "accounts.psf.org.rw" },
            { protocol: "http", hostname: "127.0.0.1" },
            { protocol: "http", hostname: "localhost" },
        ],
    },

    async rewrites() {
        return [
            {
                source: "/api/v1/:path*",
                destination: "http://127.0.0.1:8000/api/v1/:path*",
            },
        ];
    },
};

export default nextConfig;
