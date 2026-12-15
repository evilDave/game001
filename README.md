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

## Multiplayer development

Multiplayer needs the game server, a [Cloudflare Worker](https://developers.cloudflare.com/workers/)
in [server/](server/), with its settings in [wrangler.jsonc](wrangler.jsonc). `npm start` runs it
for you: Vite starts Cloudflare's local tool (`wrangler dev`, on port 8787) beside the game, and
forwards every request under `/api/` to it, so the game and the server share one address. Its
output appears in the same terminal, and stopping `npm start` stops both. No Cloudflare account
is needed to work locally.

To check the server is up, open <http://localhost:5173/api/health> (or whichever port Vite
reports); it answers `{"ok":true}`.

To try a game with several players, open the game in two or more browser windows on the same
machine. Single-player works without the server.

## Deployment

Every push to `main` runs lint, the formatting check, the typecheck and the build in GitHub
Actions ([.github/workflows/deploy.yml](.github/workflows/deploy.yml)), then deploys the build to
GitHub Pages at <https://evildave.github.io/game001/>. If any check fails, the live site is left as
it was. A deploy can also be started by hand from the repository's Actions tab.

## Credits

Invite codes are drawn from the [EFF short word list](https://www.eff.org/deeplinks/2016/07/new-wordlists-random-passphrases)
by the Electronic Frontier Foundation, used under the
[Creative Commons Attribution 4.0 International licence](https://creativecommons.org/licenses/by/4.0/).
One word ("yo-yo") is left out, as hyphens separate the words of a code.
