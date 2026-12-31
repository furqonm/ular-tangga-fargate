import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  server: { proxy: { '/api': 'http://localhost:8080' } },
  build: {
    chunkSizeWarningLimit: 1200,
    // Fixed names on purpose: during a canary the page may come from the old version and the script from the new one.
    // With a hash in the name that request would end in a 404.
    rollupOptions: { output: { entryFileNames: 'app.js', assetFileNames: 'app[extname]' } },
  },
  test: { include: ['src/**/*.test.ts', 'server/**/*.test.mjs'] },
});
