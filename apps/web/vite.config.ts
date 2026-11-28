/// <reference types="vitest/config" />
/**
 * Responsibility: build/test config and the dev/preview proxy that forwards
 * `/coze/*` to Coze Studio and adds the Authorization header.
 * Why: the token stays in a server-side env var and never reaches the browser
 * bundle, and same-origin requests need no CORS setup on the backend.
 * For production, put an equivalent reverse proxy (nginx/Caddy) in front.
 */
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), ['COZE_']);
  const proxy = {
    '/coze': {
      target: env.COZE_BASE_URL || 'http://localhost:8888',
      changeOrigin: true,
      rewrite: (path: string) => path.replace(/^\/coze/, ''),
      headers: env.COZE_API_TOKEN ? { Authorization: `Bearer ${env.COZE_API_TOKEN}` } : {},
    },
  };
  return {
    plugins: [react()],
    build: { outDir: '../../build/web', emptyOutDir: true },
    server: { proxy },
    preview: { proxy },
    test: {
      environment: 'jsdom',
      globals: true,
      setupFiles: ['./tests/setup.ts'],
      include: ['tests/**/*.test.{ts,tsx}'],
      coverage: {
        provider: 'v8',
        include: ['src/**'],
        exclude: ['src/main.tsx', 'src/**/*.css'],
        reportsDirectory: '../../artifacts/coverage-web',
      },
    },
  };
});
