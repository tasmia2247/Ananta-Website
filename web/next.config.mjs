const API = process.env.API_URL || 'http://localhost:3500';
const isProd = process.env.NODE_ENV === 'production';

const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isProd ? '' : " 'unsafe-eval'"}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "media-src 'self' blob:",
  "font-src 'self' data:",
  "connect-src 'self'" + (isProd ? '' : ' ws: http://localhost:*'),
  'frame-src https://www.youtube-nocookie.com https://player.vimeo.com https://www.google.com',
  "frame-ancestors 'self'",
  "base-uri 'self'",
  "form-action 'self'",
].join('; ');

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  distDir: process.env.NEXT_DIST_DIR || '.next',
  // Media and the public API are proxied so the browser only ever talks to this origin.
  async rewrites() {
    return [
      { source: '/uploads/public/:path*', destination: `${API}/uploads/public/:path*` },
      { source: '/api/public/:path*', destination: `${API}/api/public/:path*` },
    ];
  },
  // Company pages were folded into the Business units explorer (#slug opens that company).
  async redirects() {
    return [{ source: '/business-units/:slug', destination: '/business-units#:slug', permanent: true }];
  },
  async headers() {
    return [{
      source: '/:path*',
      headers: [
        { key: 'Content-Security-Policy', value: csp },
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
      ],
    }];
  },
};

export default nextConfig;
