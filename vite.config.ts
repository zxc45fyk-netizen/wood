import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  // 상대 경로: GitHub Pages(/wood/) 와 로컬 어디서든 동작
  base: './',
  plugins: [react(), tailwindcss()],
  server: { host: true, port: 5173 },
  build: { chunkSizeWarningLimit: 1600 },
});
