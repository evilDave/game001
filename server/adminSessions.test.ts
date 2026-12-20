import { describe, expect, it } from 'vitest';
import {
  AdminLockout,
  adminCookie,
  hashToken,
  newToken,
  readCookie,
  samePassword,
  sessionCookieHeader,
} from './adminSessions';
import { SERVER_CONFIG } from './config';

const { wrongTriesAllowed, wrongTriesWindowSeconds, lockoutSeconds } = SERVER_CONFIG.admin;
const SECOND = 1000;

/** A lockout on a clock the test moves by hand. */
function lockoutAt(start = 1_000_000) {
  const clock = { now: start };
  return { lockout: new AdminLockout(() => clock.now), clock };
}

describe('AdminLockout', () => {
  it('locks an address out once it gives the allowed number of wrong passwords', () => {
    const { lockout } = lockoutAt();
    for (let i = 0; i < wrongTriesAllowed - 1; i++) lockout.wrong('1.2.3.4');
    expect(lockout.locked('1.2.3.4')).toBe(false);
    lockout.wrong('1.2.3.4');
    expect(lockout.locked('1.2.3.4')).toBe(true);
  });

  it('keeps each address apart', () => {
    const { lockout } = lockoutAt();
    for (let i = 0; i < wrongTriesAllowed; i++) lockout.wrong('1.2.3.4');
    expect(lockout.locked('5.6.7.8')).toBe(false);
  });

  it('forgets wrong passwords older than the window', () => {
    const { lockout, clock } = lockoutAt();
    for (let i = 0; i < wrongTriesAllowed - 1; i++) lockout.wrong('1.2.3.4');
    clock.now += wrongTriesWindowSeconds * SECOND + 1;
    lockout.wrong('1.2.3.4');
    expect(lockout.locked('1.2.3.4')).toBe(false);
  });

  it('lifts the lockout once its time after the latest wrong password has passed', () => {
    const { lockout, clock } = lockoutAt();
    for (let i = 0; i < wrongTriesAllowed; i++) lockout.wrong('1.2.3.4');
    clock.now += lockoutSeconds * SECOND - 1;
    expect(lockout.locked('1.2.3.4')).toBe(true);
    clock.now += 2;
    expect(lockout.locked('1.2.3.4')).toBe(false);
  });

  it('starts counting afresh after a lockout', () => {
    const { lockout, clock } = lockoutAt();
    for (let i = 0; i < wrongTriesAllowed; i++) lockout.wrong('1.2.3.4');
    clock.now += lockoutSeconds * SECOND + 1;
    expect(lockout.locked('1.2.3.4')).toBe(false);
    lockout.wrong('1.2.3.4');
    expect(lockout.locked('1.2.3.4')).toBe(false);
  });
});

describe('samePassword', () => {
  it('matches only the same password', async () => {
    expect(await samePassword('admin', 'admin')).toBe(true);
    expect(await samePassword('admim', 'admin')).toBe(false);
    expect(await samePassword('', 'admin')).toBe(false);
    expect(await samePassword('admin2', 'admin')).toBe(false);
  });
});

describe('session tokens', () => {
  it('are random hex of the configured length, never the same twice', () => {
    const a = newToken();
    expect(a).toMatch(new RegExp(`^[0-9a-f]{${SERVER_CONFIG.admin.tokenBytes * 2}}$`));
    expect(newToken()).not.toBe(a);
  });

  it('are kept as a hash, not as themselves', async () => {
    const token = newToken();
    const hash = await hashToken(token);
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(hash).not.toBe(token);
    expect(await hashToken(token)).toBe(hash);
  });
});

describe('the session cookie', () => {
  it('is Secure and named by the config on Cloudflare', () => {
    expect(adminCookie(undefined)).toEqual({ name: SERVER_CONFIG.admin.cookieName, secure: true });
    expect(adminCookie('')).toEqual({ name: SERVER_CONFIG.admin.cookieName, secure: true });
  });

  it('locally is named for the server and goes without Secure, so plain http keeps it', () => {
    expect(adminCookie('game001_admin_8797')).toEqual({
      name: 'game001_admin_8797',
      secure: false,
    });
  });

  it('lasts the session time, only for the admin requests, out of reach of the page', () => {
    const header = sessionCookieHeader(adminCookie(undefined), 'abc');
    expect(header).toBe(
      `game001_admin=abc; HttpOnly; Secure; SameSite=Strict; Path=/api/admin; ` +
        `Max-Age=${SERVER_CONFIG.admin.sessionDays * 24 * 60 * 60}`,
    );
  });

  it('is cleared on signing out', () => {
    const header = sessionCookieHeader(adminCookie('local_1'), '');
    expect(header).toBe('local_1=; HttpOnly; SameSite=Strict; Path=/api/admin; Max-Age=0');
  });

  it('is read from a Cookie header by its name', () => {
    expect(readCookie('a=1; game001_admin=tok=en; b=2', 'game001_admin')).toBe('tok=en');
    expect(readCookie('a=1', 'game001_admin')).toBeUndefined();
    expect(readCookie(null, 'game001_admin')).toBeUndefined();
  });
});
