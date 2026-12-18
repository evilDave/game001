/**
 * Ports for `npm start`, so several checkouts of this repo (the main one and every git worktree
 * beside it) can each run their own copy of the game and its local game server at once.
 *
 * Each checkout takes a block of ports. Block 0 is the base ports below; block N adds N times the
 * step to each. The first block whose ports are all free wins, preferring the block this checkout
 * used last. Used by vite.config.ts, which runs the Vite dev server (the game) on the block's game
 * port and starts the game server (`wrangler dev`) on its server port.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { connect, createServer } from 'node:net';
import { join } from 'node:path';

export const DEV_PORTS_CONFIG = {
  /** Port of the Vite dev server (the game) in block 0, TCP port. */
  baseGamePort: 5173,
  /** Port of the local game server (`wrangler dev`) in block 0, TCP port. */
  baseServerPort: 8787,
  /** Block N's ports are the base ports plus N times this, ports. */
  blockStep: 10,
  /** How many blocks there are to choose from, so how many checkouts can run at once. */
  blockCount: 10,
  /**
   * Addresses each port must be free on. Both loopbacks, since on macOS a server listening on every
   * address does not stop another one listening on 127.0.0.1.
   */
  loopbackHosts: ['127.0.0.1', '::1'],
  /** How long to wait for an answer when checking whether something is listening, milliseconds. */
  probeTimeoutMs: 300,
  /** File in the checkout's root folder that remembers the block it used last (git ignores it). */
  stateFile: '.dev-ports.json',
  /**
   * Environment variable holding the block picked for this run, so Vite's own restarts (after a
   * config edit) keep it: Vite reads the config again while the old server still holds the ports.
   */
  blockEnvVariable: 'GAME001_DEV_PORT_BLOCK',
};

/** One checkout's ports for a run of `npm start`. */
export interface DevPorts {
  /** Which block, from 0. */
  block: number;
  /** The Vite dev server (the game). */
  game: number;
  /** The local game server (`wrangler dev`). */
  server: number;
}

const portsOfBlock = (block: number): DevPorts => ({
  block,
  game: DEV_PORTS_CONFIG.baseGamePort + block * DEV_PORTS_CONFIG.blockStep,
  server: DEV_PORTS_CONFIG.baseServerPort + block * DEV_PORTS_CONFIG.blockStep,
});

const isValidBlock = (value: unknown): value is number =>
  Number.isInteger(value) &&
  (value as number) >= 0 &&
  (value as number) < DEV_PORTS_CONFIG.blockCount;

/** Whether something answers a connection on the port. */
const isAnswering = (port: number, host: string) =>
  new Promise<boolean>((resolve) => {
    const socket = connect({ port, host });
    socket.setTimeout(DEV_PORTS_CONFIG.probeTimeoutMs);
    socket.once('connect', () => {
      socket.destroy();
      resolve(true);
    });
    socket.once('timeout', () => {
      socket.destroy();
      resolve(false);
    });
    socket.once('error', () => resolve(false));
  });

/** Whether a server could listen on the port. */
const canListen = (port: number, host: string) =>
  new Promise<boolean>((resolve) => {
    const server = createServer();
    server.once('error', (error: NodeJS.ErrnoException) =>
      // A machine with no IPv6 loopback has nothing there to clash with.
      resolve(error.code === 'EADDRNOTAVAIL' || error.code === 'EAFNOSUPPORT'),
    );
    server.listen({ port, host, exclusive: true }, () => server.close(() => resolve(true)));
  });

const isFree = async (port: number) => {
  for (const host of DEV_PORTS_CONFIG.loopbackHosts) {
    if ((await isAnswering(port, host)) || !(await canListen(port, host))) {
      return false;
    }
  }
  return true;
};

const lastBlock = (statePath: string): number | undefined => {
  if (!existsSync(statePath)) {
    return undefined;
  }
  try {
    const { block } = JSON.parse(readFileSync(statePath, 'utf8')) as { block?: unknown };
    return isValidBlock(block) ? block : undefined;
  } catch {
    return undefined;
  }
};

/**
 * Picks this checkout's ports for the run: the block already picked earlier in this run, else the
 * first free block, trying the one this checkout used last first. Throws if every block is in use.
 */
export async function pickDevPorts(root: string): Promise<DevPorts> {
  const picked = Number(process.env[DEV_PORTS_CONFIG.blockEnvVariable]);
  if (isValidBlock(picked)) {
    return portsOfBlock(picked);
  }
  const statePath = join(root, DEV_PORTS_CONFIG.stateFile);
  const last = lastBlock(statePath);
  const allBlocks = Array.from({ length: DEV_PORTS_CONFIG.blockCount }, (_, block) => block);
  const candidates =
    last === undefined ? allBlocks : [last, ...allBlocks.filter((b) => b !== last)];
  for (const block of candidates) {
    const ports = portsOfBlock(block);
    if ((await isFree(ports.game)) && (await isFree(ports.server))) {
      process.env[DEV_PORTS_CONFIG.blockEnvVariable] = String(block);
      writeFileSync(statePath, `${JSON.stringify({ block }, null, 2)}\n`);
      return ports;
    }
  }
  throw new Error(
    `No free ports for the game: all ${DEV_PORTS_CONFIG.blockCount} blocks have a port in use. ` +
      `Stop another checkout's npm start, or raise blockCount in tools/devPorts.ts.`,
  );
}
