import type { NextConfig } from 'next';

// The browser always talks to the web origin; Next proxies /api/v1 to the FastAPI backend.
// This keeps the session cookie first-party and lets the widget call one origin.
// Rewrites are resolved at build time, so API_INTERNAL_URL is a build argument in Docker.
const apiUrl = process.env.API_INTERNAL_URL ?? 'http://localhost:8000';

const nextConfig: NextConfig = {
  output: 'standalone',
  outputFileTracingRoot: __dirname,
  poweredByHeader: false,
  reactStrictMode: true,
  eslint: { ignoreDuringBuilds: true },
  async rewrites() {
    return [{ source: '/api/v1/:path*', destination: `${apiUrl}/api/v1/:path*` }];
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        ],
      },
      // The app itself must not be framed; the widget script is meant to be embedded anywhere.
      { source: '/((?!widget\\.js).*)', headers: [{ key: 'X-Frame-Options', value: 'SAMEORIGIN' }] },
      { source: '/widget.js', headers: [{ key: 'Access-Control-Allow-Origin', value: '*' }, { key: 'Cache-Control', value: 'public, max-age=300' }] },
    ];
  },
};

export default nextConfig;
