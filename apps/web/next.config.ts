import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  output: 'export',
  trailingSlash: true,
  images: { unoptimized: true },
  reactStrictMode: true,
  turbopack: {
    resolveAlias: { crypto: { browser: './src/lib/empty-module.ts' } },
  },
  poweredByHeader: false,
  transpilePackages: [
    '@kitolune/ui',
    '@kitolune/tool-registry',
    '@kitolune/processing-core',
    '@kitolune/pdf-engine',
    '@kitolune/local-storage',
    '@kitolune/offline-manager',
  ],
};

export default nextConfig;
