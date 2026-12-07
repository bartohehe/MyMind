import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Wymagane przez obraz Dockera — buduje minimalny serwer w .next/standalone.
  output: 'standalone',
  // Sterownik Postgresa i argon2 (natywny moduł z prebuildem per platforma)
  // wymagamy w runtime zamiast je bundlować.
  serverExternalPackages: ['pg', '@node-rs/argon2'],
  // Stare zakładki: leki przeniesione do profilu.
  async redirects() {
    return [{ source: '/leki', destination: '/profil#leki', permanent: false }];
  },
};

export default nextConfig;
