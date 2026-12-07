import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  // 상대 경로: Vercel 루트 주소·하위 경로·로컬 어디서든 동작
  base: './',
  plugins: [react(), tailwindcss()],
  server: { host: true, port: 5173 },
  build: { chunkSizeWarningLimit: 1600 },
});
