import { spawn, type ChildProcess } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';
import { pickDevPorts, type DevPorts } from './tools/devPorts.ts';

/** Requests under this path go to the game server; everything else is the game's own files. */
const SERVER_PATH = '/api';
/** The admin page's path, for the line that lists this checkout's addresses. */
const ADMIN_PATH = '/admin';
/** The game server's health check, under SERVER_PATH, for the same line. */
const HEALTH_PATH = `${SERVER_PATH}/health`;

/**
 * Runs the game server locally (Cloudflare's `wrangler dev`) alongside the Vite dev server, so
 * `npm start` gives the whole game, multiplayer included, at one address. Both use this checkout's
 * own ports (tools/devPorts.ts), so other checkouts can run theirs at the same time.
 */
function localGameServer(ports: DevPorts): Plugin {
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
        ['dev', '--port', String(ports.server), '--show-interactive-dev-session=false'],
        {
          // node_modules/.bin is on the PATH under npm scripts.
          stdio: ['ignore', 'inherit', 'inherit'],
          env: { ...process.env, WRANGLER_HIDE_BANNER: 'true' },
        },
      );
      server.on('error', (error) => vite.config.logger.error(`Game server: ${error.message}`));
      vite.httpServer?.once('listening', () => {
        const game = `http://localhost:${ports.game}`;
        vite.config.logger.info(
          `\n  This checkout's ports (block ${ports.block}): game ${game}/ · admin ${game}${ADMIN_PATH}` +
            ` · game server ${game}${HEALTH_PATH} (wrangler dev on ${ports.server})\n`,
        );
      });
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

export default defineConfig(async ({ command, isPreview }) => {
  // Only the dev server (`npm start`) runs the game server, so only it needs this checkout's ports.
  const ports =
    command === 'serve' && !isPreview ? await pickDevPorts(import.meta.dirname) : undefined;
  return {
    // Relative asset paths, so the build works at any URL path (GitHub Pages serves it at /game001/).
    base: './',
    plugins: ports ? [localGameServer(ports)] : [],
    server: ports && {
      open: true,
      port: ports.game,
      // Never drift off this checkout's port: another checkout may be using the next one.
      strictPort: true,
      proxy: {
        [SERVER_PATH]: { target: `http://localhost:${ports.server}`, ws: true },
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
  };
});
