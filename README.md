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
| `npm start` / `npm run dev` | Start the Vite dev server              |
| `npm run build`             | Type-check and build to `dist/`        |
| `npm run preview`           | Serve the production build locally     |
| `npm run typecheck`         | Run the TypeScript compiler, no output |
| `npm run lint`              | Lint with ESLint                       |
| `npm run lint:fix`          | Lint and auto-fix                      |
| `npm run format`            | Format everything with Prettier        |
| `npm run format:check`      | Check formatting without writing       |

## Deployment

Every push to `main` runs lint, the formatting check, the typecheck and the build in GitHub
Actions ([.github/workflows/deploy.yml](.github/workflows/deploy.yml)), then deploys the build to
GitHub Pages at <https://evildave.github.io/game001/>. If any check fails, the live site is left as
it was. A deploy can also be started by hand from the repository's Actions tab.
