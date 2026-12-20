import { ADMIN_API_PATH } from '../shared/admin';
import { SERVER_CONFIG } from './config';

/**
 * The parts of signing in to the admin page that need no Cloudflare APIs (design decision 35): the
 * lockout after wrong passwords, session tokens and the session cookie. The Registry keeps the
 * sessions (server/registry.ts) and server/admin.ts answers the requests.
 */

const MS_PER_SECOND = 1000;
const SECONDS_PER_DAY = 24 * 60 * 60;

/**
 * Locks out an address that gives too many wrong admin passwords. Kept in memory, so a restart of
 * the Registry (a deploy, the object being put away when idle, or restarting `npm start`) forgets
 * it: with one owner and a long password that is acceptable, and locally it means a restart always
 * lets the admin back in.
 */
export class AdminLockout {
  /** Each address's wrong passwords still counting, when, milliseconds since 1970. */
  private readonly tries = new Map<string, number[]>();
  /** Addresses locked out, until when. */
  private readonly until = new Map<string, number>();

  constructor(private readonly now: () => number) {}

  /** Count a wrong password from `address`, locking it out once there are too many. */
  wrong(address: string): void {
    const { wrongTriesAllowed, lockoutSeconds } = SERVER_CONFIG.admin;
    const tries = [...this.recent(address), this.now()];
    this.tries.set(address, tries);
    if (tries.length >= wrongTriesAllowed) {
      // Locked until a full lockout after this, the latest wrong try; its tries are spent.
      this.until.set(address, this.now() + lockoutSeconds * MS_PER_SECOND);
      this.tries.delete(address);
    }
  }

  /** Whether `address` is locked out now. */
  locked(address: string): boolean {
    const until = this.until.get(address);
    if (until === undefined) return false;
    if (until > this.now()) return true;
    this.until.delete(address);
    return false;
  }

  /** The address's wrong tries still counting, forgetting older ones. */
  private recent(address: string): number[] {
    const since = this.now() - SERVER_CONFIG.admin.wrongTriesWindowSeconds * MS_PER_SECOND;
    return (this.tries.get(address) ?? []).filter((at) => at > since);
  }
}

/** A new session token: random bytes as hex. Only the browser keeps it; the server, its hash. */
export function newToken(): string {
  return hex(crypto.getRandomValues(new Uint8Array(SERVER_CONFIG.admin.tokenBytes)));
}

/** The SHA-256 of a token, as hex: what the server keeps, so its storage holds no live token. */
export async function hashToken(token: string): Promise<string> {
  return hex(new Uint8Array(await sha256(token)));
}

/**
 * Whether a password is the right one, taking as long whatever it is, so the time an answer takes
 * gives nothing away. Both are hashed first, as the comparison needs equal lengths.
 */
export async function samePassword(given: string, right: string): Promise<boolean> {
  const [a, b] = await Promise.all([sha256(given), sha256(right)]);
  const x = new Uint8Array(a);
  const y = new Uint8Array(b);
  let difference = 0;
  for (let i = 0; i < x.length; i++) difference |= x[i] ^ y[i];
  return difference === 0;
}

/** The session cookie: its name, and whether browsers may send it only over `https`. */
export interface AdminCookie {
  name: string;
  secure: boolean;
}

/**
 * The session cookie on this server: `Secure` and named by the config, except on the local server,
 * which names its own (`LOCAL_ADMIN_COOKIE`, see server/env.ts) and serves plain `http`.
 */
export function adminCookie(localName: string | undefined): AdminCookie {
  return localName
    ? { name: localName, secure: false }
    : { name: SERVER_CONFIG.admin.cookieName, secure: true };
}

/**
 * A `Set-Cookie` header holding `token` for another session's time, or clearing the cookie when
 * `token` is empty. `HttpOnly` keeps it from the page's scripts, `SameSite=Strict` from other
 * sites, and the path sends it only with admin requests.
 */
export function sessionCookieHeader(cookie: AdminCookie, token: string): string {
  const maxAge = token ? SERVER_CONFIG.admin.sessionDays * SECONDS_PER_DAY : 0;
  return (
    `${cookie.name}=${token}; HttpOnly; ${cookie.secure ? 'Secure; ' : ''}SameSite=Strict; ` +
    `Path=${ADMIN_API_PATH}; Max-Age=${maxAge}`
  );
}

/** A cookie's value from a `Cookie` header. */
export function readCookie(header: string | null, name: string): string | undefined {
  for (const part of (header ?? '').split(';')) {
    const [key, ...value] = part.trim().split('=');
    if (key === name) return value.join('=');
  }
  return undefined;
}

function sha256(text: string): Promise<ArrayBuffer> {
  return crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
}

function hex(bytes: Uint8Array): string {
  return [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
}
