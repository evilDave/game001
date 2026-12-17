import { spawn, type ChildProcess } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';

/** Where the local game server (`wrangler dev`) listens while developing. */
const LOCAL_SERVER_PORT = 8787;
/** Requests under this path go to the game server; everything else is the game's own files. */
const SERVER_PATH = '/api';

/**
 * Runs the game server locally (Cloudflare's `wrangler dev`) alongside the Vite dev server, so
 * `npm start` gives the whole game, multiplayer included, at one address.
 */
function localGameServer(): Plugin {
  let server: ChildProcess | undefined;
  const stop = () => {
    server?.kill('SIGINT');
    server = undefined;
  };
  return {
    name: 'local-game-server',
    apply: 'serve',
    configureServer(vite) {
      // wrangler.jsonc serves the built game from dist/, and wrangler will not start without it.
      mkdirSync('dist', { recursive: true });
      server = spawn(
        'wrangler',
        ['dev', '--port', String(LOCAL_SERVER_PORT), '--show-interactive-dev-session=false'],
        {
          // node_modules/.bin is on the PATH under npm scripts.
          stdio: ['ignore', 'inherit', 'inherit'],
          env: { ...process.env, WRANGLER_HIDE_BANNER: 'true' },
        },
      );
      server.on('error', (error) => vite.config.logger.error(`Game server: ${error.message}`));
      vite.httpServer?.on('close', stop);
      process.on('exit', stop);
      // Node does not run 'exit' handlers when a signal ends it, which would leave the server
      // running after Vite has gone.
      for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP'] as const) {
        process.once(signal, () => {
          stop();
          process.exit();
        });
      }
    },
  };
}

export default defineConfig({
  // Relative asset paths, so the build works at any URL path (GitHub Pages serves it at /game001/).
  base: './',
  plugins: [localGameServer()],
  server: {
    open: true,
    proxy: {
      [SERVER_PATH]: { target: `http://localhost:${LOCAL_SERVER_PORT}`, ws: true },
    },
  },
  build: {
    rolldownOptions: {
      // Two pages: the game, and the owner's admin page (served at /admin; see design.md
      // decision 11 of the add-multiplayer change).
      input: { game: 'index.html', admin: 'admin.html' },
    },
    // Babylon.js is large; avoid a warning on every build.
    chunkSizeWarningLimit: 2000,
  },
});
