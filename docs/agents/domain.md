# Domain Docs

How the engineering skills should consume this repo's domain documentation when exploring the
codebase.

## Before exploring, read these

- **`GLOSSARY.md`** at the repo root: the domain terms.
- **`docs/design.md`**: the living design document (vision, decisions with their reasons,
  milestones, open questions).
- **`openspec/specs/`**: the agreed requirements. Read the specs that touch the area you're about
  to work in.
- **`openspec/changes/`**: plans in progress. Check for an open change in the same area.

If `GLOSSARY.md` doesn't exist, **proceed silently**. Don't flag its absence or suggest creating it
upfront. The `/domain-modeling` skill creates it lazily when terms actually get resolved.

## Where decisions go

This repo does not use ADRs or `docs/adr/`. Record design decisions, with their reasons, in
`docs/design.md`. Larger design questions go through OpenSpec (see `CLAUDE.md`). When a skill asks
for an ADR, record the decision in `docs/design.md` instead.

## File structure

```
/
├── GLOSSARY.md
├── docs/design.md
├── openspec/
│   ├── specs/        ← agreed requirements
│   └── changes/      ← plans in progress
├── src/              ← game client
├── server/           ← multiplayer server
└── shared/           ← code used by both
```

## Use the glossary's vocabulary

When your output names a domain concept (in an issue title, a refactor proposal, a hypothesis, a
test name), use the term as defined in `GLOSSARY.md`. Don't drift to synonyms the glossary
explicitly avoids.

If the concept you need isn't in the glossary yet, that's a signal: either you're inventing
language the project doesn't use (reconsider) or there's a real gap (note it for
`/domain-modeling`).

## Flag decision conflicts

If your output contradicts a decision in `docs/design.md` or an agreed spec in `openspec/specs/`,
say so explicitly rather than silently overriding it:

> _Contradicts the design decision on X in docs/design.md, but worth reopening because…_
