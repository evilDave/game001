# game001

A browser game built with Vite, TypeScript and Babylon.js (`@babylonjs/core`).

Scripts: `npm start` / `npm run dev`, `npm run build`, `npm run typecheck`, `npm run lint`,
`npm run format`.

Before every commit, and again before every push, run `npm run lint`, `npm run typecheck` and
`npm run format:check` over the whole repo, even for docs-only changes. If the format check
fails, run `npm run format`. Never push if any check fails: the deploy runs the same checks and
fails on them.

Git hooks in `.githooks/` (pre-commit and pre-push) run these checks and block the commit or push
if any fail. `npm install` turns them on (the `prepare` script sets `core.hooksPath`). Do not
bypass them with `--no-verify`.

## How we work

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

## Current work: multiplayer

Multiplayer is planned and agreed with the owner, and is being built. The plan is the OpenSpec
change [openspec/changes/add-multiplayer](openspec/changes/add-multiplayer/): `proposal.md` (what
and why), `specs/` (requirements with scenarios), `design.md` (how, and why), `tasks.md` (the
work, in order, with progress as ticked boxes).

- To continue it, use the `openspec-apply-change` skill on `add-multiplayer`. Start at the first
  unticked task, unless the owner names another.
- The feature as planned is confirmed: build its tasks without asking again. Anything the plan
  does not cover, or that would change it, is a new decision: ask first, as above.
- Task 8.1 needs the owner (a Cloudflare account and secrets). Everything before group 8 runs
  locally.

### Workflow

- Work directly on `main`. No branches or git worktrees for now, and only one agent working on
  the repo at a time.
- Do not use subagents. Do the work in the main session.
- Committing is fine, but **never push to GitHub** unless the user explicitly asks in that
  moment. Leave pushing to the user. Pushes to `main` will deploy the game (GitHub Pages), so
  nothing unchecked should reach `main` on GitHub.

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
