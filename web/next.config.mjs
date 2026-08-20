/** @type {import('next').NextConfig} */
const nextConfig = {
    reactStrictMode: true,

    eslint: {
        // Lint errors (unescaped quotes, <img>, etc.) shouldn't block production builds.
        ignoreDuringBuilds: true,
    },

    async rewrites() {
        const apiBase =
            process.env.NEXT_PUBLIC_API_BASE_URL || "http://127.0.0.1:8000";
        return [
            {
                source: "/api/v1/:path*",
                destination: `${apiBase}/api/v1/:path*`,
            },
            {
                source: "/uploads/:path*",
                destination: `${apiBase}/uploads/:path*`,
            },
        ];
    },
};

export default nextConfig;
