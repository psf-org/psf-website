/** @type {import('next').NextConfig} */
const nextConfig = {
    reactStrictMode: true,
    images: {
        remotePatterns: [
            { protocol: "https", hostname: "accounts.psf.org.rw" },
            { protocol: "http", hostname: "127.0.0.1" },
            { protocol: "http", hostname: "localhost" },
        ],
    },
    async rewrites() {
        return [
            // Local dev convenience: proxy /api/v1/* to the FastAPI backend
            {
                source: "/api/v1/:path*",
                destination: "http://127.0.0.1:8000/api/v1/:path*",
            },
        ];
    },
};

export default nextConfig;
