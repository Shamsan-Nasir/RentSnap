/** @type {import('next').NextConfig} */

const nextConfig = {

    // Docker optimization
    output: 'standalone',

    // Image optimization
    images: {
        formats: ['image/avif', 'image/webp'],

        remotePatterns: [
            {
                protocol: 'http',
                hostname: 'localhost',
                port: '8000',
                pathname: '/media/**',
            },
            {
                protocol: 'http',
                hostname: '127.0.0.1',
                port: '8000',
                pathname: '/media/**',
            },
            {
                protocol: 'https',
                hostname: 'rentsnap.getlogicgate.com',
                pathname: '/media/**',
            },
        ],
    },

    // Response compression
    compress: true,

    // React development checks
    reactStrictMode: true,

    // Security headers
    async headers() {
        return [
            {
                source: '/:path*',

                headers: [
                    {
                        key: 'X-Content-Type-Options',
                        value: 'nosniff',
                    },
                    {
                        key: 'X-Frame-Options',
                        value: 'DENY',
                    },
                    {
                        key: 'Referrer-Policy',
                        value: 'strict-origin-when-cross-origin',
                    },
                    {
                        key: 'Cross-Origin-Opener-Policy',
                        value: 'same-origin',
                    },
                ],
            },
        ];
    },
};

export default nextConfig;
