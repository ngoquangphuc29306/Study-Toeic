import type {NextConfig} from 'next';

// The R2 host is already visible in every signed media URL; exposing it lets the browser open
// the connection (DNS + TLS) while the first signing request is still in flight.
const r2Account = process.env.TOEIC_R2_ACCOUNT_ID;
const toeicMediaOrigin = process.env.TOEIC_MEDIA_STORAGE === 'r2' && r2Account && /^[a-f0-9]{32}$/.test(r2Account)
  ? `https://${r2Account}.r2.cloudflarestorage.com` : '';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  env: { NEXT_PUBLIC_TOEIC_MEDIA_ORIGIN: toeicMediaOrigin },
  async redirects() {
    return [{
      source: '/app',
      has: [{ type: 'query', key: 'tab', value: 'games' }],
      destination: '/app/games',
      permanent: false,
    }];
  },
  eslint: {
    ignoreDuringBuilds: true,
  },
  typescript: {
    ignoreBuildErrors: false,
  },
  // Allow access to remote image placeholder.
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'picsum.photos',
        port: '',
        pathname: '/**', // This allows any path under the hostname
      },
    ],
  },
  output: 'standalone',
  // Worktrees may sit below unrelated lockfiles in the user's home directory.
  // Trace this application only so standalone builds remain portable.
  outputFileTracingRoot: process.cwd(),
  transpilePackages: ['motion'],
  webpack: (config, {dev}) => {
    // HMR is disabled in AI Studio via DISABLE_HMR env var.
    // Do not modifyâfile watching is disabled to prevent flickering during agent edits.
    if (dev && process.env.DISABLE_HMR === 'true') {
      config.watchOptions = {
        ignored: /.*/,
      };
    }
    return config;
  },
};

export default nextConfig;
