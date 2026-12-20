import { adminSession, DEPLOY_TARGETS, type AdminSession } from '../admin/session';

/**
 * Whether this copy of the game has the dev menu: the one place that decides it (design decisions
 * 28 and 35). The dev menu, the start screen's Dev and Admin buttons and the dev settings kept in
 * the browser all follow it.
 *
 * - `admin`: they appear only for a browser signed in as admin at the admin page. Every copy that
 *   can sign in: `npm start` (password `admin`), the Cloudflare copy, and the GitHub Pages copy
 *   when it was built with its own password.
 * - `off`: none of them, and dev settings kept in the browser are ignored.
 *
 * Decided when the game is built, from `VITE_DEPLOY_TARGET`, which each deploy workflow sets. A
 * build that does not say where it is deployed, or a Pages build without its password, has no dev
 * menu, so a missed setting fails closed.
 */
export type DevMenuAccess = 'admin' | 'off';

export interface BuildInfo {
  /** True under the Vite dev server (`npm start`), false in a built copy. */
  devServer: boolean;
  /** Where this build is deployed, from `VITE_DEPLOY_TARGET`; unset in a plain local build. */
  deployTarget: string | undefined;
  /** Whether the build keeps a Pages password to sign in with (`__PAGES_PASSWORD__`). */
  pagesPassword: boolean;
}

export function devMenuAccess(build: BuildInfo): DevMenuAccess {
  if (build.devServer) return 'admin';
  if (build.deployTarget === DEPLOY_TARGETS.cloudflare) return 'admin';
  if (build.deployTarget === DEPLOY_TARGETS.pages && build.pagesPassword) return 'admin';
  return 'off';
}

/** This build's access to the dev menu. */
export const DEV_MENU_ACCESS: DevMenuAccess = devMenuAccess({
  devServer: import.meta.env.DEV,
  deployTarget: import.meta.env.VITE_DEPLOY_TARGET,
  pagesPassword: __PAGES_PASSWORD__ !== null,
});

/**
 * Whether this browser may use the dev menu: the build has one and the browser is signed in as
 * admin. Asked once as the game loads, so signing in or out at the admin page is seen when the game
 * loads again. A session that cannot be checked (the server is down) counts as signed out.
 */
export async function signedInAsAdmin(
  access: DevMenuAccess = DEV_MENU_ACCESS,
  session: Pick<AdminSession, 'signedIn'> = adminSession(),
): Promise<boolean> {
  if (access === 'off') return false;
  return session.signedIn().catch(() => false);
}
