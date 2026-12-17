import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  async headers() {
    return [
      {
        headers: [
          // Blocks clickjacking by refusing to render inside any frame.
          // `form-action` is omitted: wallet claims redirect to pay.google.com.
          {
            key: 'Content-Security-Policy',
            value: "frame-ancestors 'none'; base-uri 'self'",
          },
          { key: 'X-Frame-Options', value: 'DENY' },
          {
            key: 'Strict-Transport-Security',
            value: 'max-age=63072000; includeSubDomains',
          },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        ],
        source: '/:path*',
      },
      {
        headers: [{ key: 'Cache-Control', value: 'no-store' }],
        source: '/admin/:path*',
      },
      {
        headers: [
          {
            key: 'Permissions-Policy',
            value: 'camera=(self)',
          },
        ],
        source: '/admin/:path*',
      },
    ]
  },
  outputFileTracingIncludes: {
    '/*': ['./public/brand/**/*'],
  },
  reactStrictMode: true,
}

export default nextConfig
