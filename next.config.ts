import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  async headers() {
    return [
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
