import type { NextConfig } from 'next';
const api = process.env.API_URL?.trim().replace(/\/+$/, '') || 'http://127.0.0.1:4010';
if (process.env.VERCEL === '1' && process.env.VERCEL_ENV !== 'development') {
  const origin = new URL(api);
  if (origin.protocol !== 'https:' || origin.origin !== api) {
    throw new Error('Set API_URL to the HTTPS backend origin without /api in Vercel.');
  }
}
const config: NextConfig = {
  // Next.js 16 loads this file as ESM on some hosts, where __dirname is undefined.
  turbopack: { root: process.cwd() },
  poweredByHeader: false,
  agentRules: false,
  // the order workbook is about 15 MB; Next cuts uploads at 10 MB unless told otherwise (Express allows 40)
  experimental: { proxyClientMaxBodySize: '42mb', proxyTimeout: 120_000 },
  // the browser only talks to this server; /api is passed on to Express
  rewrites: async () => [{ source: '/api/:path*', destination: `${api}/api/:path*` }],
};
export default config;
