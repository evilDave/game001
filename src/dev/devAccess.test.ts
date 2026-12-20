import { describe, expect, it } from 'vitest';
import { DEPLOY_TARGETS } from '../admin/session';
import { devMenuAccess, signedInAsAdmin } from './devAccess';

describe('devMenuAccess', () => {
  const build = { devServer: false, deployTarget: undefined, pagesPassword: false };

  it('gives the admin a dev menu under npm start and on the Cloudflare copy', () => {
    expect(devMenuAccess({ ...build, devServer: true })).toBe('admin');
    expect(devMenuAccess({ ...build, deployTarget: DEPLOY_TARGETS.cloudflare })).toBe('admin');
  });

  it('gives the Pages copy a dev menu only when it was built with its password', () => {
    expect(devMenuAccess({ ...build, deployTarget: DEPLOY_TARGETS.pages })).toBe('off');
    expect(
      devMenuAccess({ ...build, deployTarget: DEPLOY_TARGETS.pages, pagesPassword: true }),
    ).toBe('admin');
  });

  it('has no dev menu in a build that does not say where it runs, or names an unknown place', () => {
    expect(devMenuAccess(build)).toBe('off');
    expect(devMenuAccess({ ...build, deployTarget: 'elsewhere', pagesPassword: true })).toBe('off');
  });
});

describe('signedInAsAdmin', () => {
  const session = (answer: () => Promise<boolean>) => ({ signedIn: answer });

  it('asks the session where the build has a dev menu', async () => {
    expect(
      await signedInAsAdmin(
        'admin',
        session(async () => true),
      ),
    ).toBe(true);
    expect(
      await signedInAsAdmin(
        'admin',
        session(async () => false),
      ),
    ).toBe(false);
  });

  it('counts a session that cannot be checked as signed out', async () => {
    const offline = session(() => Promise.reject(new Error('offline')));
    expect(await signedInAsAdmin('admin', offline)).toBe(false);
  });

  it('never asks where the build has no dev menu', async () => {
    let asked = false;
    const watching = session(async () => {
      asked = true;
      return true;
    });
    expect(await signedInAsAdmin('off', watching)).toBe(false);
    expect(asked).toBe(false);
  });
});
