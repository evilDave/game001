import { defineConfig } from 'vite';

export default defineConfig({
  server: {
    open: true,
  },
  build: {
    // Babylon.js is large; avoid a warning on every build.
    chunkSizeWarningLimit: 2000,
  },
});
