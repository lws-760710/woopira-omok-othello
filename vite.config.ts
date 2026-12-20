import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// GitHub Pages는 /저장소이름/ 아래에서 서비스되므로 배포 빌드에서만 BASE_PATH를 넘긴다
const base = process.env.BASE_PATH ?? '/';
// 화면에 보여 줄 버전: 배포 시 커밋 앞 7자리, 로컬은 dev
const version = (process.env.GITHUB_SHA ?? 'dev').slice(0, 7);
const buildDate = new Date().toISOString().slice(0, 10);

export default defineConfig({
  base,
  define: {
    __APP_VERSION__: JSON.stringify(`${buildDate} · ${version}`),
  },
  plugins: [
    react(),
    VitePWA({
      registerType: 'prompt', // 새 버전은 받아만 두고, 대국 중이 아닐 때 적용 (src/pwa.ts)
      injectRegister: false, // src/pwa.ts에서 직접 등록
      includeAssets: ['favicon.png', 'apple-touch-icon.png'],
      manifest: {
        name: '흑백스톤: 오목 & 리버시',
        short_name: '흑백스톤',
        description: '오목과 리버시를 AI 또는 친구와 즐기는 보드게임',
        lang: 'ko',
        start_url: base,
        scope: base,
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#f6efe4',
        theme_color: '#4a2c14',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,png,svg,ico,webmanifest,mp3}'],
        cleanupOutdatedCaches: true,
        clientsClaim: true,
      },
    }),
  ],
  worker: { format: 'es' },
  test: {
    include: ['src/**/*.test.ts'],
  },
});
