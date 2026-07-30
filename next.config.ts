import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    unoptimized: true, // <-- ВОТ ЭТА СТРОЧКА ОТКЛЮЧИТ БЛОКИРОВКУ
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'api.sofascore.app',
        port: '',
        pathname: '/api/v1/team/**',
      },
      {
        protocol: 'https',
        hostname: 'img.sofascore.com',
        port: '',
        pathname: '/api/v1/player/**',
      }
    ],
  },
};

export default nextConfig;