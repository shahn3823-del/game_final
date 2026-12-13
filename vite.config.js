import { defineConfig } from 'vite';
import { resolve } from 'node:path';

// GitHub Pages 주소는 https://<계정>.github.io/<저장소 이름>/ 이다.
// 배포(GitHub Actions) 때는 저장소 이름을 자동으로 읽고, 직접 정하려면 VITE_BASE=/이름/ 을 준다.
// 개발(npm run dev) 때는 '/'.
const repo = process.env.GITHUB_REPOSITORY?.split('/')[1];
const base = process.env.VITE_BASE ?? (repo ? `/${repo}/` : '/');

export default defineConfig({
  base,
  build: {
    rollupOptions: {
      input: {
        index: resolve(import.meta.dirname, 'index.html'),
        phone: resolve(import.meta.dirname, 'phone/index.html'),
        screen: resolve(import.meta.dirname, 'screen/index.html'),
        play: resolve(import.meta.dirname, 'play/index.html'),
        record: resolve(import.meta.dirname, 'record/index.html'),
        measure: resolve(import.meta.dirname, 'measure/index.html'),
      },
    },
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.js'],
  },
});
