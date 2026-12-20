/// <reference types="vite/client" />

interface ImportMetaEnv {
  /**
   * Where this build is deployed: `cloudflare` or `pages`, set by each deploy workflow. Unset in
   * `npm start` and a plain local build (src/dev/devAccess.ts).
   */
  readonly VITE_DEPLOY_TARGET?: string;
}

/**
 * The GitHub Pages build's admin password as a salted hash (vite.config.ts, src/admin/
 * pagesPassword.ts): null in every other build, and in a Pages build without its password.
 */
declare const __PAGES_PASSWORD__: import('./admin/pagesPassword').PagesPasswordHash | null;
