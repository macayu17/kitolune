import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  output: 'export',
  trailingSlash: true,
  images: { unoptimized: true },
  reactStrictMode: true,
  poweredByHeader: false,
  turbopack: {
    resolveAlias: {
      '@embedpdf/engines/pdfium-direct-engine': './src/lib/no-direct-engine.ts',
    },
  },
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
