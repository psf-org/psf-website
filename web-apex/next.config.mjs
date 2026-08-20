/** @type {import('next').NextConfig} */
const nextConfig = {
    reactStrictMode: true,

    eslint: {
        ignoreDuringBuilds: true,
    },

    experimental: {
        optimizePackageImports: [],
    },

    images: {
        remotePatterns: [
            { protocol: "http", hostname: "localhost", port: "8000" },
            { protocol: "http", hostname: "127.0.0.1", port: "8000" },
            { protocol: "https", hostname: "accounts.psf.org.rw" },
            { protocol: "https", hostname: "psf.org.rw" },
        ],
    },

    async rewrites() {
        return [
            {
                source: "/api/v1/:path*",
                destination: "http://127.0.0.1:8000/api/v1/:path*",
            },
            {
                source: "/uploads/:path*",
                destination: "http://127.0.0.1:8000/uploads/:path*",
            },
        ];
    },
};

export default nextConfig;
