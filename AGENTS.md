# game001

A browser game built with Vite, TypeScript and Babylon.js (`@babylonjs/core`).

Scripts: `npm start` / `npm run dev`, `npm run build`, `npm run typecheck`, `npm run lint`,
`npm run format`, `npm test` (Vitest; `npm run test:watch` to rerun on save), and
`npm run secrets:push` (loads the deployed copies' admin passwords from `secrets/` into GitHub; see
the README).

Before every commit, and again before every push, run `npm run lint`, `npm run typecheck`,
`npm run format:check` and `npm test` over the whole repo, even for docs-only changes. If the
format check fails, run `npm run format`. Never push if any check fails: the deploy runs the same
checks and fails on them.

Git hooks in `.githooks/` (pre-commit and pre-push) run these checks and block the commit or push
if any fail. `npm install` turns them on (the `prepare` script sets `core.hooksPath`). Do not
bypass them with `--no-verify`.

## How we work

This repo follows the shared way of working: one GitHub issue per piece of work, a manager session
that plans and a worker session per issue, each in its own worktree. The rules are in
`~/.claude/skills/feature-worktree/way-of-working.md`, and the `feature-worktree` skill has the
procedure.

@~/.claude/skills/feature-worktree/way-of-working.md

### Way of working settings

| Setting         | This repo                                                                                                                                                                                                                            |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Base branch     | `main`                                                                                                                                                                                                                               |
| Order file      | `WORK-ORDER.md`                                                                                                                                                                                                                      |
| Checks          | `npm run lint && npm run typecheck && npm run format:check && npm test` (the same as the git hooks and the deploy). If the format check fails, run `npm run format`.                                                                 |
| Worktree setup  | Automatic: `npm ci` on the Node version in `.nvmrc`.                                                                                                                                                                                 |
| Run             | `npm start`. It picks this checkout's own block of ports (`tools/devPorts.ts`), so other checkouts can run theirs at once, and prints one line with this checkout's game, admin and game server addresses.                           |
| Hand-over setup | Nothing to load: each worktree's local game server starts empty. Say which address to open, in two or more browser windows for multiplayer, and `<address>/admin` with the password `admin` (set by `npm start`) for the admin page. |
| Status board    | GitHub only                                                                                                                                                                                                                          |
| Specs           | OpenSpec, in `openspec/changes/`, for work that needs design first (run it as `npx openspec`)                                                                                                                                        |
| Domain docs     | `GLOSSARY.md`, `docs/design.md` and `openspec/specs/` (see `docs/agents/domain.md`)                                                                                                                                                  |
| Merge           | Rebase and merge                                                                                                                                                                                                                     |

### Reach a shared understanding before building

- When asked to make something, do not start building straight away. Ask questions until we
  share an understanding of what is wanted.
- Make as few assumptions as possible. When something is unclear, ask instead of guessing.
- Always confirm before creating a new feature, even when the request seems clear.

### Record design decisions

- [docs/design.md](docs/design.md) is the living design document: the vision, genre reference,
  decisions (with reasons), milestones and open questions. Keep it up to date as we go: whenever a
  design decision is made or changed, record it there in the same change. Check it before
  proposing anything, so new work does not contradict earlier decisions.
- For larger design questions, record the decisions and the reasoning behind them in the repo.
- Use [OpenSpec](https://github.com/Fission-AI/OpenSpec) for this when it is needed. It is set up
  in `openspec/` (changes in `openspec/changes/`, agreed specs in `openspec/specs/`); its skills
  are in `.agents/skills/`, and its project guidance in `openspec/config.yaml`. It is a dev
  dependency, not installed globally: where its skills say `openspec ...`, run `npx openspec ...`.

### Workflow

- Every piece of work is a GitHub issue, done by its own worker session on its own
  `feature/<name>` branch and worktree, following the way of working above. Several workers may
  run at once.
- The manager session, in the main checkout, writes no code. It plans (issues and
  `WORK-ORDER.md`) and starts workers. It commits its own planning and docs changes on `main` and
  pushes them straight away.
- A worker leaves its work uncommitted for the user to check. It commits, pushes its branch and
  opens a PR only when the user says to ship. Never merge a PR: the user merges it with Rebase and
  merge. Pushes to `main` deploy the game (GitHub Pages), so nothing unchecked should reach `main`
  on GitHub.
- Do not use subagents. Do the work in the session itself.

### Configuration, not magic numbers

- Anything that can be configured should be configurable: speeds, sizes, colours, light levels,
  volumes, timings, sensitivities and so on. These all become part of game balance.
- No magic numbers in game code. Every tunable value lives in a clear, logical configuration
  place, under a descriptive name, with its units noted.

### Dependencies

- Prefer vanilla TypeScript and what Babylon.js already provides.
- A library may be added for something Babylon does not offer, but always confirm before adding
  one. Libraries are chosen carefully, so present the options and trade-offs and let the user
  choose.

## Current work

What to work on next, and in what order, is in [WORK-ORDER.md](WORK-ORDER.md).

Multiplayer is built and deployed. Its plan is archived in
[openspec/changes/archive/2026-12-18-add-multiplayer](openspec/changes/archive/2026-12-18-add-multiplayer/), and its requirements are now the agreed specs in `openspec/specs/`
(`multiplayer-session`, `multiplayer-round`, `game-server-admin`).

## Agent skills

### Issue tracker

Issues live in GitHub Issues on `evilDave/game001`, worked with the `gh` CLI. See
`docs/agents/issue-tracker.md`.

### Triage labels

The five default triage labels (`needs-triage`, `needs-info`, `ready-for-agent`,
`ready-for-human`, `wontfix`). See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` at the root. Decisions are recorded in `docs/design.md` and
OpenSpec, not ADRs. See `docs/agents/domain.md`.
