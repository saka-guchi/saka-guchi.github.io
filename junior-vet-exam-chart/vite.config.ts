import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import fs from 'node:fs';
import path from 'node:path';
import pkg from './package.json';

// 日本標準時（JST: UTC+9）でタイムスタンプを生成（GitHub Actions等のUTCサーバーでも日本時間で記録）
const getJstTimestamp = () => {
  const parts = new Intl.DateTimeFormat('ja-JP', {
    timeZone: 'Asia/Tokyo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(new Date());
  const p = Object.fromEntries(parts.map(x => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}:${p.second} (日本時間)`;
};
const buildTimestamp = getJstTimestamp();

// public/version.json を最新バージョン・ビルド日時で同期
try {
  const publicDir = path.resolve(__dirname, 'public');
  if (!fs.existsSync(publicDir)) {
    fs.mkdirSync(publicDir, { recursive: true });
  }
  fs.writeFileSync(
    path.resolve(publicDir, 'version.json'),
    JSON.stringify({ version: pkg.version, buildTimestamp }, null, 2),
    'utf-8'
  );
} catch (e) {
  console.warn('version.json sync warning:', e);
}

export default defineConfig({
  base: process.env.VITE_BASE_PATH || './',
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
    __BUILD_TIMESTAMP__: JSON.stringify(buildTimestamp),
  },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      workbox: {
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        cleanupOutdatedCaches: true,
        skipWaiting: true,
        clientsClaim: true,
        runtimeCaching: [
          {
            urlPattern: /version\.json$/,
            handler: 'NetworkOnly',
          },
          {
            // 過去問スキャン画像・参考書スキャン画像を上限付きでオフラインキャッシュ
            urlPattern: /\/(pages|refbooks)\/.*\.(webp|png|jpg|jpeg)$/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'exam-and-refbook-images',
              expiration: {
                maxEntries: 250,
                maxAgeSeconds: 60 * 60 * 24 * 30,
              },
            },
          },
        ],
      },
      includeAssets: [
        'favicon.svg',
        'apple-touch-icon.png',
        'pwa-192x192.png',
        'pwa-512x512.png',
        'maskable-icon-512x512.png'
      ],
      manifest: {
        name: 'みならい獣医さんの中学受験カルテ',
        short_name: '獣医さんカルテ',
        description: '中学受験向け学習Webアプリ - 過去問 満点トレーナー',
        theme_color: '#2563EB',
        background_color: '#F5F7FB',
        display: 'standalone',
        icons: [
          {
            src: 'pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any'
          },
          {
            src: 'pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any'
          },
          {
            src: 'maskable-icon-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable'
          }
        ]
      }
    })
  ],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('final-challenge-kantogakuin-')) {
            return 'exam-data-kantogakuin';
          }
          if (id.includes('final-challenge-202') || id.includes('final-challenge-pages')) {
            return 'exam-data-yasuda';
          }
          if (
            id.includes('pokederu-') ||
            id.includes('ichimon-itto-all')
          ) {
            return 'refbook-data';
          }
        },
      },
    },
  },
  server: {
    port: 3000
  }
});

