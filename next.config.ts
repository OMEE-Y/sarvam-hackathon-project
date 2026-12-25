import type { NextConfig } from 'next';

const config: NextConfig = {
  serverExternalPackages: ['mongodb'],
  async headers() {
    return [{ source: '/:path*', headers: [
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      { key: 'X-Frame-Options', value: 'DENY' },
      { key: 'Referrer-Policy', value: 'no-referrer' },
      { key: 'Permissions-Policy', value: 'microphone=(self), camera=(self), geolocation=()' }
    ] }];
  }
};
export default config;
