const supabase = process.env.NEXT_PUBLIC_SUPABASE_URL ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL) : null;

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Polices : gardées un an par le navigateur. Photos : un mois.
  async headers() {
    return [
      { source: '/fonts/:file*', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] },
      { source: '/vendor/:file*', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] },
      { source: '/photos/:file*', headers: [{ key: 'Cache-Control', value: 'public, max-age=2592000' }] },
      { source: '/maillot/:file*', headers: [{ key: 'Cache-Control', value: 'public, max-age=2592000' }] },
      { source: '/data/:file*', headers: [{ key: 'Cache-Control', value: 'public, max-age=86400, stale-while-revalidate=604800' }] },
    ];
  },
  // Photos envoyées par les membres : seules celles de notre propre base sont redimensionnées
  images: {
    remotePatterns: [supabase && { protocol: supabase.protocol.replace(':', ''), hostname: supabase.hostname, port: supabase.port, pathname: '/storage/v1/object/public/**' }].filter(Boolean),
    deviceSizes: [640, 1080, 1920],
    imageSizes: [96, 256, 384],
    minimumCacheTTL: 60 * 60 * 24 * 31,
  },
  // L'annuaire des clubs est fabriqué juste avant la mise en ligne : on l'emporte avec les pages qui le lisent
  experimental: {
    outputFileTracingIncludes: {
      '/': ['./public/data/clubs.json'],
      '/clubs': ['./public/data/clubs.json'],
      '/clubs/[dep]': ['./public/data/clubs.json'],
      '/inscription': ['./public/data/clubs.json'],
      '/sitemap.xml': ['./public/data/clubs.json'],
      '/**/opengraph-image': ['./public/maillot/og-*', './public/fonts/affiche/*'],
    },
  },
};

module.exports = nextConfig;
