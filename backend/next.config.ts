import type { NextConfig } from 'next';
import path from 'node:path';

const nextConfig: NextConfig = {
  outputFileTracingRoot: path.resolve(process.cwd()),
  poweredByHeader: false,
  logging: {
    fetches: {
      fullUrl: false,
    },
  },
};

export default nextConfig;
