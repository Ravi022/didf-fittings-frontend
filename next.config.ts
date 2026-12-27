import type { NextConfig } from 'next';
const api = process.env.API_URL ?? 'http://127.0.0.1:4010';
const config: NextConfig = {
  turbopack: { root: __dirname },
  poweredByHeader: false,
  agentRules: false,
  // the order workbook is about 15 MB; Next cuts uploads at 10 MB unless told otherwise (Express allows 40)
  experimental: { proxyClientMaxBodySize: '42mb', proxyTimeout: 120_000 },
  // the browser only talks to this server; /api is passed on to Express
  rewrites: async () => [{ source: '/api/:path*', destination: `${api}/api/:path*` }],
};
export default config;
