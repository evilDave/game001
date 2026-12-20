import { describe, expect, it } from 'vitest';
import { ADMIN_STATUS } from '../../shared/admin';
import { ADMIN_CONFIG } from '../config/admin';
import { hashPagesPassword } from './pagesPassword';
import { forgetOldPassword, pagesSession, serverSession } from './session';

/** A stand-in for the browser's localStorage. */
function memoryStorage(): Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> {
  const items = new Map<string, string>();
  return {
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => void items.set(key, value),
    removeItem: (key) => void items.delete(key),
  };
}

const ROUNDS = 1000;
const BASE = 'http://localhost:5173/admin';

/** A stand-in for fetch that answers with `status` and `body`, and records what it was asked. */
function answering(status: number, body?: unknown) {
  const asked: { url: string; method: string; body?: string }[] = [];
  const fetcher = async (input: RequestInfo | URL, init?: RequestInit) => {
    asked.push({ url: String(input), method: init?.method ?? 'GET', body: init?.body as string });
    return body === undefined ? new Response(null, { status }) : Response.json(body, { status });
  };
  return { fetcher: fetcher as typeof fetch, asked };
}

describe('the Pages session', () => {
  it('lasts across visits until signing out', async () => {
    const kept = await hashPagesPassword('open sesame', ROUNDS);
    const storage = memoryStorage();
    expect(await pagesSession(kept, storage).signedIn()).toBe(false);
    expect(await pagesSession(kept, storage).signIn('open sesame')).toBeNull();
    // A later visit: a new session on the same storage.
    expect(await pagesSession(kept, storage).signedIn()).toBe(true);
    await pagesSession(kept, storage).signOut();
    expect(await pagesSession(kept, storage).signedIn()).toBe(false);
  });

  it('refuses a wrong password', async () => {
    const kept = await hashPagesPassword('open sesame', ROUNDS);
    const storage = memoryStorage();
    expect(await pagesSession(kept, storage).signIn('guess')).toBe('wrong-password');
    expect(await pagesSession(kept, storage).signedIn()).toBe(false);
  });

  it('is signed out by a new password', async () => {
    const storage = memoryStorage();
    const old = await hashPagesPassword('open sesame', ROUNDS);
    await pagesSession(old, storage).signIn('open sesame');
    const renewed = await hashPagesPassword('open sesame', ROUNDS);
    expect(await pagesSession(renewed, storage).signedIn()).toBe(false);
  });

  it('never signs in when the build has no password', async () => {
    const storage = memoryStorage();
    storage.setItem(ADMIN_CONFIG.pagesStorageKey, 'anything');
    expect(await pagesSession(null, storage).signedIn()).toBe(false);
    expect(await pagesSession(null, storage).signIn('')).toBe('not-set-up');
  });
});

describe('the server session', () => {
  it('asks the session route whether signed in', async () => {
    const { fetcher, asked } = answering(200, { signedIn: true });
    expect(await serverSession(BASE, fetcher).signedIn()).toBe(true);
    expect(asked[0]).toMatchObject({
      url: 'http://localhost:5173/api/admin/session',
      method: 'GET',
    });
  });

  it('cannot tell whether signed in when the server does not answer', async () => {
    const fetcher = (async () => {
      throw new TypeError('offline');
    }) as typeof fetch;
    await expect(serverSession(BASE, fetcher).signedIn()).rejects.toThrow();
  });

  it('signs in by posting the password', async () => {
    const { fetcher, asked } = answering(200, { signedIn: true });
    expect(await serverSession(BASE, fetcher).signIn('admin')).toBeNull();
    expect(asked[0].method).toBe('POST');
    expect(JSON.parse(asked[0].body ?? '')).toEqual({ password: 'admin' });
  });

  it('says why a sign-in was refused', async () => {
    const reasons = [
      [ADMIN_STATUS.wrongPassword, 'wrong-password'],
      [ADMIN_STATUS.tooManyTries, 'too-many-tries'],
      [ADMIN_STATUS.notSetUp, 'not-set-up'],
      [500, 'unreachable'],
    ] as const;
    for (const [status, why] of reasons) {
      expect(await serverSession(BASE, answering(status).fetcher).signIn('x')).toBe(why);
    }
  });

  it('signs out with DELETE', async () => {
    const { fetcher, asked } = answering(200, { signedIn: false });
    await serverSession(BASE, fetcher).signOut();
    expect(asked[0].method).toBe('DELETE');
  });
});

describe('forgetOldPassword', () => {
  it('removes a password the admin page kept before sessions', () => {
    const storage = memoryStorage();
    storage.setItem(ADMIN_CONFIG.oldPasswordStorageKey, 'secret');
    forgetOldPassword(storage);
    expect(storage.getItem(ADMIN_CONFIG.oldPasswordStorageKey)).toBeNull();
  });
});
