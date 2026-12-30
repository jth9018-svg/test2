import { defineConfig } from 'vite';

export default defineConfig({
  // GitHub Pages의 하위 경로(/test2/)에서도 파일을 찾도록 상대 경로로 빌드한다.
  base: './',
});
