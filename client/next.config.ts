import type { NextConfig } from 'next'
const server = (process.env.NEXT_PUBLIC_SERVER_URL || 'http://localhost:4000').replace(/\/$/, '')
const config: NextConfig = {
  devIndicators: false,
  reactStrictMode: true,
  async rewrites() {
    return [{ source: '/community/:path*', destination: server + '/community/:path*' }]
  },
}
export default config
