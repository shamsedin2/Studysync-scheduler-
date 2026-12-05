import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // In development, /api calls are proxied to the Express server so the
    // frontend can use relative URLs and avoid CORS issues.
    proxy: {
      '/api': 'http://localhost:5001',
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: './src/test/setup.js',
    css: false,
    // `npm run test:coverage`: CI fails if coverage drops below the thresholds,
    // the same safety net the API suite has (docs/TESTING.md).
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{js,jsx}'],
      exclude: ['src/main.jsx', 'src/test/**', 'src/**/*.test.{js,jsx}'],
      reporter: ['text', 'html', 'json-summary'],
      thresholds: { statements: 85, branches: 80, functions: 75, lines: 85 },
    },
  },
});
