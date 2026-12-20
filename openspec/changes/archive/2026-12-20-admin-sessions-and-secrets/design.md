# Design

## Context

game001's admin page (design.md decision 35) asks for the admin password, keeps the password itself
in the browser's localStorage until Sign out, and sends it as a `Bearer` header with every admin
request. The Registry object checks it and counts wrong ones in its SQLite `lockouts` table: 5 in 15
minutes lock the address out for an hour, kept across restarts. The game's Dev and Admin buttons
(decision 28) appear when the kept password still works. Locally the password came from
`.dev.vars`, copied into worktrees by `.worktreeinclude`; on Cloudflare it is the `ADMIN_PASSWORD`
repository secret, uploaded with each deploy. The GitHub Pages copy is static files only: its admin
page cannot reach a server, so it has no sign-in and no dev menu.

game002 (evilDave/game002 #43) does the same job with server sessions, an in-memory lockout, a
Pages sign-in against a hashed password, a build target that decides the dev menu, and a script
that loads per-copy password files into the GitHub secrets. The owner wants game001 to match it,
except where noted below.

## Goals / Non-Goals

**Goals:** game002's behaviour for sign-in, sessions, lockout, the Pages sign-in, the dev menu's
access and the secrets files, with game001's own names, paths and config style.

**Non-goals:** a game server for the Pages copy (its admin page signs in and out only); changing
what the admin page shows or does once signed in; game002's records, Tailscale address,
`ALLOW_CLEAR` and fairness rules, which game001 has no counterpart for.

## Decisions

1. **The local password is passed, not written.** `npm start` runs `wrangler dev` with
   `--var ADMIN_PASSWORD:admin`, which takes precedence over a `.dev.vars` if one is left over
   (checked by hand). No file is made, and `.worktreeinclude` goes. game002 instead writes the
   line into `.dev.vars` when it is missing; the result is the same, but a stale file there wins.
   The password is a constant in `vite.config.ts`'s dev-server plugin, which never runs in a build,
   so the server code has no default.
2. **Sessions live in the Registry.** Signing in makes 32 random bytes as a hex token. The Registry
   keeps `SHA-256(token)` and its expiry in a new SQLite table
   `admin_sessions(token_hash TEXT PRIMARY KEY, expires_at INTEGER)`. Checking a session pushes its
   expiry 30 days on and the answer sets the cookie again. An expired row is deleted when seen, and
   by the daily clean-up. Sign out deletes the row.
3. **Routes.** `/api/admin/session`: `GET` answers `{ signedIn }`, `POST { password }` signs in,
   `DELETE` signs out. Every other admin route answers 401 without a live session. The `Bearer`
   header and `passwordFrom`/`adminAuthorization` go.
4. **The cookie.** `game001_admin=<token>; HttpOnly; Secure; SameSite=Strict; Path=/api/admin;
Max-Age=2592000`; sign-out sends `Max-Age=0`. Every admin answer has `Cache-Control: no-store`
   (as now). The path is `/api/admin`, narrower than game002's `/api/`, because every admin request
   in game001 is under it; the game's WebSocket requests then never carry the cookie.
5. **Local cookie.** `npm start` also passes `--var LOCAL_ADMIN_COOKIE:game001_admin_<serverPort>`.
   With it set, the server names the cookie by that value and leaves out `Secure`. Cookies ignore
   ports, so without the port in the name, checkouts on `localhost:5173`, `:5183` and so on would
   overwrite each other's sign-in. A deployed Worker never has the variable.
6. **The lockout moves to memory.** A pure `AdminLockout` class (5 wrong in 15 minutes lock the
   address for 15 minutes after the latest; the right password does not clear earlier tries, as in
   game002) lives in the Registry object's memory, so a restart, a deploy or the object being
   evicted when idle lifts it. The `adminPasswords` entry leaves `SERVER_CONFIG.limits`; the SQLite
   `lockouts` table keeps the other limits. Old `adminPasswords` rows run out and are cleaned up as
   now.
7. **The 1 s delay happens in the Worker**, after the Registry has answered "wrong", so the single
   Registry object is never held up by a guesser.
8. **Refusals.** Statuses: 403 wrong password, 429 too many tries, 503 admin not set up (no
   `ADMIN_PASSWORD`; does not count as a wrong try), 401 sign in first. The answer body is empty,
   as now; the admin page shows its own text for each status, from `src/config/admin.ts`, as game001
   keeps every text in config. game002 sends the text from the server instead.
9. **One sign-in interface in the browser.** `src/admin/session.ts`: `AdminSession` with
   `signedIn()`, `signIn(password)` (the reason it failed, or null) and `signOut()`;
   `serverSession()` uses `/api/admin/session`; `pagesSession(kept, storage)` checks in the
   browser; `adminSession()` picks one for this build. The admin page and the dev menu's check both
   use it. Any password kept by the old page (`game001.admin.password`) is removed when the admin
   page or the game loads.
10. **The Pages password.** `src/admin/pagesPassword.ts`: PBKDF2-SHA-256 through WebCrypto, 600,000
    rounds, a 16-byte random salt, 256 bits out, all as hex. `vite.config.ts` hashes
    `PAGES_ADMIN_PASSWORD` when `VITE_DEPLOY_TARGET` is `pages` and defines `__PAGES_PASSWORD__`
    (null otherwise, with a warning when the Pages password is missing). Signed in, the browser keeps
    the hash under `game001.admin.pages`; `signedIn()` is "kept equals the build's hash", so a new
    password signs everyone out. This keeps casual players out only: anyone reading the code can set
    the key. On Pages that unlocks only the dev menu, which changes nothing for anyone else.
11. **Build target.** `src/dev/devAccess.ts`: `devMenuAccess({ devServer, deployTarget,
pagesPassword })` is `admin` under the dev server, for `cloudflare`, and for `pages` with a
    password; otherwise `off`. `devAllowed` in `devSettings.ts` becomes
    `access === 'admin' && await adminSession().signedIn()` (a failure counts as no), keeping its
    one top-level await so kept settings apply before the game reads its config.
12. **Secrets files.** `secrets/cloudflare.env` → `ADMIN_PASSWORD`, `secrets/pages.env` →
    `PAGES_ADMIN_PASSWORD`, each one line `ADMIN_PASSWORD=<password>`, git-ignored
    (`secrets/*.env`), with committed `.example` files. `tools/secrets.ts`, run by
    `npm run secrets:push` (Node runs TypeScript directly), makes a missing file from its example,
    skips one with no password, and otherwise runs `gh secret set <NAME>` with the password on
    stdin. It never prints a password: a `gh` error has it replaced by `***`, and the error's cause
    is left off. Files and `gh` sit behind an injected interface so the rules are unit-tested. It is
    in `tools/` (game001's folder for Node tooling), where game002 uses `scripts/`.
13. **Workflows.** Cloudflare: `VITE_DEPLOY_TARGET=cloudflare` on the build, and it still stops
    when `ADMIN_PASSWORD` is missing (game002 warns and deploys). Pages: warns when
    `PAGES_ADMIN_PASSWORD` is missing, and builds with `VITE_DEPLOY_TARGET=pages` and the password.
14. **The admin page on Pages** shows the sign-in form, then only "Signed in", Sign out and Back to
    the game: there is no server to show.

## Risks / Trade-offs

- The Pages sign-in is not real security. It is acceptable because it guards only the dev menu of
  a copy with no shared state.
- An in-memory lockout is forgotten when the Registry restarts or is evicted, so a patient guesser
  gets more tries. The 1 s delay and a long password keep that slow.
- Everyone signed in today is signed out once, as the old kept password no longer works.

## Unconfirmed

- The Pages deploy warns rather than stops when `PAGES_ADMIN_PASSWORD` is missing (game002's way;
  the copy then has no dev menu).
- Refusal texts come from the admin page's config, not the server (decision 8).
- The cookie path `/api/admin` (decision 4) and `tools/secrets.ts` (decision 12).
