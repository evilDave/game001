Issue: #19

# Proposal

## Why

The owner wants game001's admin sign-in, dev menu, secrets and deploys to work the way game002's
do (evilDave/game002 #43), so the two games are run the same way. Today game001's admin page
keeps the password itself in the browser and sends it with every request, and a lockout from a few
typos lasts an hour and outlives restarts, which strands a local checkout. The password has to be
typed into `gh` by hand, and the GitHub Pages copy has no admin sign-in or dev menu at all.

## What Changes

- **Locally the admin password is always `admin`**: `npm start` passes it to the local game
  server. No `.dev.vars` file is needed, and `.worktreeinclude` (which only copied it) goes.
- **Sign-in makes a session.** Signing in at the admin page gets a random token in an `HttpOnly`
  cookie, kept for 30 days from its last use and renewed on every use. The server keeps only the
  token's hash. The browser no longer keeps the password. Sign out ends the session.
  **BREAKING**: an admin signed in today is signed out once and signs in again.
- **Locally each checkout names its own cookie**, carrying its server's port, and sends it without
  `Secure`, so several checkouts on `localhost` keep separate sign-ins.
- **game002's lockout:** 5 wrong passwords from one address in 15 minutes lock it out for 15
  minutes after the latest. It is kept in memory, so a restart lifts it. Each wrong password is
  answered after 1 second.
- **Refusals say why:** a wrong password, too many tries, sign in first, or "admin is not set up"
  when the server has no password (which no longer counts as a wrong try).
- **The GitHub Pages copy gets an admin sign-in.** Pages has no server, so its build keeps a
  salted PBKDF2 hash of its own password (`PAGES_ADMIN_PASSWORD`). The browser checks a password
  against that hash, then opens the dev menu and the Admin button. This only keeps casual players
  out: anyone who reads the code can get past it. Pages has no game server, so its admin page only
  signs in and out.
- **Every build says where it runs** (`VITE_DEPLOY_TARGET`: `cloudflare` or `pages`). The dev
  menu exists in `npm start`, the Cloudflare copy, and a Pages build that has its password. A build
  that does not say where it runs has no dev menu.
- **Each copy's password is kept in its own git-ignored file** (`secrets/cloudflare.env`,
  `secrets/pages.env`, with committed `.example` files), and `npm run secrets:push` loads them into
  the GitHub secrets without ever printing them. The deploy workflows pass the secrets on.
- **Unchanged:** the Cloudflare deploy still stops when the `ADMIN_PASSWORD` secret is missing.
  The admin page stays at `/admin`.

## Capabilities

### New Capabilities

- `dev-menu-access`: who gets the dev menu, the Admin button and the dev settings, on each copy
  of the game.

### Modified Capabilities

- `game-server-admin`: "Admin access is protected" changes (sessions, the lockout, refusals with
  reasons, where each password is kept); new requirements for the sign-in lasting until Sign out
  and for the GitHub Pages copy's sign-in.

## Impact

- Server: `server/admin.ts`, `server/registry.ts` (sessions table, the lockout moves to memory),
  `server/config.ts`, `server/env.ts`, `shared/admin.ts`.
- Game and admin page: `src/admin/` (a session interface, the Pages password), `src/dev/`
  (`adminSignIn.ts` is replaced by the dev menu's access check), `src/config/admin.ts`.
- Tooling and deploys: `vite.config.ts`, `scripts/secrets.ts` (new), `secrets/*.example` (new),
  `package.json`, `.gitignore`, `.worktreeinclude` (removed), both workflows in
  `.github/workflows/`.
- Docs: `README.md`, `AGENTS.md` (hand-over setup), `docs/design.md` decisions 28 and 35.
- No new dependencies: WebCrypto (in browsers, Workers and Node) does the hashing.
