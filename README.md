# game001

A game built with [Vite](https://vite.dev), TypeScript and [Babylon.js](https://www.babylonjs.com).

## Getting started

Requires Node.js 26 (see [.nvmrc](.nvmrc); `nvm use` picks it up).

```sh
npm install
npm start      # or: npm run dev
```

## Scripts

| Script                      | What it does                           |
| --------------------------- | -------------------------------------- |
| `npm start` / `npm run dev` | Start the game and its local server    |
| `npm run build`             | Type-check and build to `dist/`        |
| `npm run preview`           | Serve the production build locally     |
| `npm run typecheck`         | Run the TypeScript compiler, no output |
| `npm run lint`              | Lint with ESLint                       |
| `npm run lint:fix`          | Lint and auto-fix                      |
| `npm run format`            | Format everything with Prettier        |
| `npm run format:check`      | Check formatting without writing       |
| `npm test`                  | Run the tests once (Vitest)            |
| `npm run test:watch`        | Rerun the tests on every save          |

## Multiplayer development

Multiplayer needs the game server, a [Cloudflare Worker](https://developers.cloudflare.com/workers/)
in [server/](server/), with its settings in [wrangler.jsonc](wrangler.jsonc). `npm start` runs it
for you: Vite starts Cloudflare's local tool (`wrangler dev`) beside the game, and forwards every
request under `/api/` to it, so the game and the server share one address. Its output appears in
the same terminal, and stopping `npm start` stops both. No Cloudflare account is needed to work
locally.

**Ports.** Several checkouts of the repo (the main one and git worktrees beside it) can each run
`npm start` at once, each with its own game and its own game server. Each checkout takes a block of
ports: block 0 is the game on 5173 and the game server on 8787, and each further block adds 10 to
both. `npm start` takes the first block that is free, preferring the one the checkout used last
(remembered in `.dev-ports.json`, which git ignores), and prints one line with the checkout's
addresses:

```text
This checkout's ports (block 1): game http://localhost:5183/ · admin http://localhost:5183/admin · game server http://localhost:5183/api/health (wrangler dev on 8797)
```

The base ports, the step and the number of blocks are in [tools/devPorts.ts](tools/devPorts.ts).

To check the server is up, open the game server address from that line (block 0:
<http://localhost:5173/api/health>); it answers `{"ok":true}`.

To try a game with several players, open the game in two or more browser windows on the same
machine. Single-player works without the server.

**Coming back.** A player whose connection ends without leaving on purpose keeps their place for
5 minutes (`awayHoldSeconds` in [shared/protocol.ts](shared/protocol.ts)): reloading, or closing
the browser and opening the game again, puts them straight back into their game. The place belongs
to the browser (it is kept in `localStorage`), so the newest tab takes it over. To play two players
on one computer, use two Chrome profiles (`game001-host` and `game001-guest`) or a private window,
not two tabs:

```bash
open -na "Google Chrome" --args --profile-directory=game001-host http://localhost:5173/
```

DevTools' Network "Offline" setting drops a player's connection (the game sees the browser go
offline, and a heartbeat finds connections that die quietly). To try a place running out without
waiting 5 minutes, lower `awayHoldSeconds` locally and do not commit it. Wrong or out-of-date
places count as wrong codes, so trying many from one machine locks it out of joining for 10
minutes, like typing wrong codes.

**The host's list.** On the host's pause screen, under the invite code, the host sees every player
(connected or away, with or without a key, or out) and those asking to join, and can kick, ban
(for this game only) or move a guest.

## The admin page

The owner watches and controls the game server from the admin page at `/admin` (locally
<http://localhost:5173/admin>, or the admin address `npm start` prints). It is part of the same build as
the game ([admin.html](admin.html), code in [src/admin/](src/admin/), settings and texts in
[src/config/admin.ts](src/config/admin.ts)).

**Signing in.** The page asks for the admin password. The server code has no default: a server
without its password refuses every sign-in and says the admin page is not set up there.

- **Locally** the password is `admin`. `npm start` hands it to the local game server itself, so
  there is no file to make, and prints it beside the admin address.
- **On Cloudflare** it is the `ADMIN_PASSWORD` repository secret, sent with each deploy.
- **On GitHub Pages** it is the `PAGES_ADMIN_PASSWORD` repository secret. Pages has no game
  server, so its build keeps a salted hash of the password and the browser checks it. That keeps
  casual players out, but anyone who reads the page's code can get past it; there it only opens the
  dev menu, and the page only signs in and out.

Both secrets are loaded from files you keep (see [Admin passwords](#admin-passwords)).

Signing in starts a session: the server sets a cookie the page's scripts cannot read, and keeps
only a hash of it. The sign-in lasts in that browser, across tabs, reloads and restarts, until
**Sign out**, or until it has gone 30 days unused. While signed in, the game's start screen shows
**Dev** (the dev menu) and **Admin** (back to this page); nobody else sees them. Each local
checkout keeps its own sign-in.

After 5 wrong passwords in 15 minutes an address is locked out for 15 minutes after the latest,
even the right password being refused, and each wrong password is answered after a second (the
settings are in [server/config.ts](server/config.ts)). The lockout is kept in memory, so
restarting the server (locally, restarting `npm start`) lifts it.

**What it shows**, refreshed every few seconds:

- **New games**: whether new games may be started, with a button to switch that off or on. While
  it is off, starting a game is refused; running games carry on and can still take players.
- **Running games**: each game's invite code and start time, its players (name, network address,
  host or guest, when they joined) and anyone waiting for the host's answer. A player whose
  connection dropped is marked "away", with how long their place is still held; a game whose host
  is away is still running.
- **Blocked addresses**: the block list.
- **History by person**: one row for each person who hosted or visited a game, told apart by a
  random identifier their browser keeps and sends when it starts or joins a game, so a renamed
  person, or one who both hosts and visits, stays one row. Each row has games hosted, games
  visited, rounds played and when they last played. Click a heading to sort by it, and a person
  to see who they played with (the hosts they visited and the guests at their games, with the
  number of games together) and the games they hosted: who joined, was refused, left or was
  removed, and how each round ended (won, abandoned, or not finished). Fetched every 30 seconds.
  Two tabs of one browser count as one person.
- **Games per day**: games started, rounds played and players joined each day (UTC).

**Controls.** Each takes a second click on the same button within a few seconds, so a stray click
does nothing.

- **Stop game**: everyone in it sees "The game was stopped.", and its code stops working.
- **Remove** a player: a guest is told they were removed and the others see them leave; removing
  the host ends the game. Removing an away player ends their held place, so they cannot come back
  without asking again.
- **Block address**, beside any player or waiting player: that address can no longer start or
  join a game, and everyone connected from it is removed, held places included. **Unblock** in the block list undoes it.
  Blocks are kept until undone.

**Privacy.** A game's history, with its names, addresses and browser identifiers, is
erased seven days after the game ended, by a clean-up that runs once a day. The block list stays
until changed. The per-day counts are kept for good and hold no names, addresses or identifiers.

Locally every browser window has the same address (usually `::1`), so blocking one blocks them
all; unblock it from the page.

## Deployment

The game is deployed to two places. They do not depend on each other.

### Checks on pull requests

Every pull request to `main` runs the same checks as the deploys, in GitHub Actions
([.github/workflows/checks.yml](.github/workflows/checks.yml)): lint, the formatting check, the
tests, the typecheck and the build. The result shows on the PR before it is merged. It deploys
nothing and uses no secrets. A new push to the PR cancels the checks still running on the older
commit.

### GitHub Pages (single-player)

Every push to `main` runs lint, the formatting check, the tests, the typecheck and the build in
GitHub Actions ([.github/workflows/deploy.yml](.github/workflows/deploy.yml)), then deploys the
build to GitHub Pages at <https://evildave.github.io/game001/>. If any check fails, the live site is
left as it was. A deploy can also be started by hand from the repository's Actions tab. This site
has no game server, so multiplayer there says it is not available. Its admin sign-in, which opens
the dev menu, uses the `PAGES_ADMIN_PASSWORD` repository secret; without it the deploy warns, and
that copy has no sign-in and no dev menu.

### Cloudflare (with multiplayer)

The game, its server and the admin page are deployed together to Cloudflare at
<https://game001.da5id.workers.dev>. This deploy only happens when started by hand:

1. Push the commits to `main`.
2. On GitHub, open **Actions → Deploy to Cloudflare → Run workflow**, and run it.

The workflow ([.github/workflows/deploy-cloudflare.yml](.github/workflows/deploy-cloudflare.yml))
always deploys the latest `main`, whichever branch it is started from. It runs lint, the
formatting check, the tests and the build (which runs the typecheck). If all of them pass, it runs
`npx wrangler deploy`, which uploads a new version, with the admin password, and makes it live.
If any check fails, the live site is left as it was. Only one deploy runs at a time; a second one
waits. The workflow uses three repository secrets: `CLOUDFLARE_API_TOKEN`,
`CLOUDFLARE_ACCOUNT_ID` and `ADMIN_PASSWORD`. If `ADMIN_PASSWORD` is missing, it stops before
building.

To check a deploy, open <https://game001.da5id.workers.dev/api/health>. It should answer
`{"ok":true,...}`.

### Admin passwords

Each deployed copy's admin password is kept in its own file in `secrets/`, which git ignores, and
loaded from there into a repository secret that its deploy passes on:

| File                     | Repository secret      | Used by                               |
| ------------------------ | ---------------------- | ------------------------------------- |
| `secrets/cloudflare.env` | `ADMIN_PASSWORD`       | Cloudflare, uploaded with each deploy |
| `secrets/pages.env`      | `PAGES_ADMIN_PASSWORD` | GitHub Pages, hashed into each build  |

Each file is one line, `ADMIN_PASSWORD=<the password>`. Keep them in the main checkout (worktrees
are deleted when their work is done, and the files would go with them). To set or change the
passwords:

1. Run `npm run secrets:push` in the main checkout. The first time, it makes both files from their
   examples (`secrets/*.example`).
2. Put each copy's password in its file.
3. Run `npm run secrets:push` again. It sets the secret of each file that has a password, giving
   the password to `gh` on its input, and never prints it. A file with no password is skipped.
4. Push or merge to `main` (or run the Pages workflow again) for GitHub Pages, and run **Deploy to
   Cloudflare** for Cloudflare.
5. Sign in on each copy's admin page to check.

GitHub never shows a secret back, so the files are where you read the passwords again (keep a copy
in a password manager too).

**Rolling back.** Cloudflare keeps the last 100 versions. To switch back to an earlier one, use
either of these:

- **Dashboard:** Workers & Pages → game001 → Deployments. Open the **⋯** menu on the version you
  want and choose **Rollback**.
- **Command line:** `npx wrangler deployments list` shows the versions. Run
  `npx wrangler rollback <version-id>` to switch to one.

A rollback does not change `main`, so the next run of the workflow will deploy the newer code
again. To undo a change for good, revert it on `main`, push, and run the workflow. Cloudflare
refuses to roll back past a change to the server's storage classes (a new `migrations` entry in
[wrangler.jsonc](wrangler.jsonc)). Every version deployed by the workflow carries the admin
password, so a rollback keeps it. The exception is a version from before the password was added
(18 December 2026). After rolling back to one of those, run the workflow again.

## Credits

Invite codes are drawn from the [EFF short word list](https://www.eff.org/deeplinks/2016/07/new-wordlists-random-passphrases)
by the Electronic Frontier Foundation, used under the
[Creative Commons Attribution 4.0 International licence](https://creativecommons.org/licenses/by/4.0/).
One word ("yo-yo") is left out, as hyphens separate the words of a code.
