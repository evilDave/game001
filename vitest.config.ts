import { defineConfig } from 'vitest/config';

/**
 * The tests' own config. Vitest reads this file instead of vite.config.ts, whose dev-server plugin
 * would pick this checkout's ports and start the local game server (wrangler) on every test run.
 * Tests sit beside the code they test, as `<name>.test.ts`, and cover plain logic only: no
 * rendering, no browser.
 */
export default defineConfig({
  // The Pages build's password hash, which vite.config.ts defines: none under test.
  define: { __PAGES_PASSWORD__: 'null' },
  test: {
    include: ['{src,server,shared,tools}/**/*.test.ts'],
    environment: 'node',
  },
});
