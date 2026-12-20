# Tasks

Each group ends in something that can be checked with `npm test` or tried locally with `npm start`
at the admin address it prints (password `admin`).

## 1. Local password

- [x] 1.1 `npm start` passes `--var ADMIN_PASSWORD:admin` to `wrangler dev`, and prints the
      password beside the admin address; remove `.worktreeinclude`. Verify the local server accepts
      `admin` with no `.dev.vars`, and with a `.dev.vars` holding another password.

## 2. Server: sessions and lockout

- [x] 2.1 Add `AdminLockout` (in memory, 5 wrong in 15 minutes, 15 minutes after the latest), with
      its settings in `server/config.ts` and the `adminPasswords` limit removed. Verify with unit
      tests of the window and the lockout's end.
- [x] 2.2 Add the `admin_sessions` table and the Registry's sign-in, session check (renewing it) and
      sign-out, with the expired sessions in the daily clean-up; `ADMIN_PASSWORD` unset answers
      "not set up" without counting. Verify with unit tests of the parts that need no Worker, and
      by hand in 2.4.
- [x] 2.3 Add `/api/admin/session` (GET, POST, DELETE), the cookie (local name and no `Secure`
      with `LOCAL_ADMIN_COOKIE`), the 1 s delay after a wrong password, the 403/429/503/401
      refusals, and require a session on every other admin route; drop the `Bearer` password.
      Verify with unit tests of the cookie and route rules.
- [x] 2.4 By hand with `curl` on the local server: sign in sets the cookie, the cookie opens
      `games`, a wrong password is answered after about 1 s, six wrong ones lock out, a restart
      lifts the lockout, and sign-out ends the session.

## 3. Browser: one sign-in

- [x] 3.1 Add `src/admin/pagesPassword.ts` and `src/admin/session.ts` (server and Pages sessions)
      with tests: the hash matches only the right password and is salted afresh, a Pages sign-in
      lasts until sign-out, a new password signs out, no password never signs in.
- [x] 3.2 Add `src/dev/devAccess.ts` with tests, and make `devAllowed` use it with the session;
      remove `src/dev/adminSignIn.ts`. Remove any old kept password on load.
- [x] 3.3 The admin page signs in, out and checks through the session, shows each refusal's text,
      and on Pages shows only "Signed in", Sign out and Back to the game.
- [ ] 3.4 By hand, locally: signed out, no Dev or Admin buttons; sign in at `/admin`, back to the
      game shows them and Dev opens the menu; a browser restart keeps the sign-in; two checkouts
      keep separate sign-ins; Sign out removes the buttons.

## 4. Builds, secrets and deploys

- [x] 4.1 `vite.config.ts` defines `__PAGES_PASSWORD__` for a Pages build. Verify a Pages build with
      a throwaway password, served by `vite preview`: a wrong password is refused, the right one
      signs in and shows the Dev and Admin buttons, Sign out clears it, and grepping `dist/` for the
      password finds nothing.
- [x] 4.2 Add `secrets/*.example`, the `.gitignore` entry and `tools/secrets.ts` with tests, and
      `npm run secrets:push`. Verify a dry run in a scratch folder with a stand-in `gh` on `PATH`.
- [x] 4.3 Workflows: Cloudflare builds with `VITE_DEPLOY_TARGET=cloudflare` and still stops without
      its secret; Pages warns without its secret and builds with `VITE_DEPLOY_TARGET=pages` and the
      password.

## 5. Docs and checks

- [x] 5.1 Update `README.md` (password, sessions, lockout, secrets, deploy), `AGENTS.md` hand-over
      setup, and `docs/design.md` decisions 28 and 35.
- [x] 5.2 Run `npm run lint`, `npm run typecheck`, `npm run format:check`, `npm test` and
      `npx openspec validate admin-sessions-and-secrets --strict`. Verify all pass.
- [ ] 5.3 After the owner deploys: sign in on the Cloudflare copy and on the Pages copy.

**Note** (20 December 2026, while building): 3.4 was tried in the agent Chrome, signed out, signed
in, Dev and Admin buttons, the Dev menu and Sign out. A browser restart and two checkouts at once are
not tried yet: the cookie's `Max-Age` and its per-port name were checked in the server's headers
only. They are left for the owner's check.

## Workflow follow-up

- Archive this change in the commit that ships #19 (the way of working).
