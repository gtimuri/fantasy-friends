import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Fantasy Football',
    short_name: 'F&F',
    description: 'Fantasy football с друзьями',
    start_url: '/',
    display: 'standalone',
    background_color: '#030805',
    theme_color: '#030805',
    lang: 'ru',
    icons: [
      { src: '/pwa/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/pwa/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
    ],
  };
}
