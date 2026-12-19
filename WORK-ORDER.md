# Work order

The order open GitHub issues should be taken in, and why. How the work itself is done is in
`AGENTS.md`, under "How we work".

**This file holds the order and the reasons, and GitHub holds the state.** An issue is taken once
it is assigned and carries a claim comment naming its worktree, and from then on the worker owns it
until it closes. It becomes available again only if its worker releases it with a comment. Nothing
here says what is in flight or done.

**Only the manager edits this file**, and only to plan: it adds new issues where they belong, moves
lines when the order changes, and drops lines of closed issues while it is there anyway. Workers
leave it alone, so parallel branches never conflict over it. The manager pushes its edits straight
away.

## Picking the next work

The manager offers a set of choices, since several workers run at once. A candidate is an issue
that:

- is in **Ready for an agent** below, read from the top;
- is open, and not claimed: unassigned, or released by its last worker with a comment;
- has every `needs #n` closed;
- does not edit the same files as an issue already claimed.

The markers on each line:

- **agent**: an agent can do the whole thing.
- **decide first**: the issue sets out options. The worker puts them to the user with a
  recommendation before it builds anything.
- **human**: a deploy, a console step, a device, a mailbox, or a business, clinical or legal call.
  Not for an agent.
- **needs #n**: wait until that issue closes.
- **held**: waiting on someone outside the team (named on the line).

## Ready for an agent

1. #4 Rejoining after a reload or a dropped connection · decide first · the owner agrees the plan in
   `openspec/changes/add-rejoining/` (checked against #2's changes to the server's history and the
   protocol) before anything is built.
2. #10 Automated tests · decide first · which test runner (a new library). Early, so later work
   comes with tests. Leaves the multiplayer code alone while #4 changes it.
3. #11 Dev menu covers the whole screen on a phone held upright · agent · small layout fix in
   `src/dev/`.
4. #12 More sound effects · decide first · which sounds, recorded in `docs/design.md`.
5. #14 Level 1: a second level, reached by escaping Level 0 · decide first · an OpenSpec change
   agreed with the owner (theme, moving between levels, multiplayer). The design can start now;
   building waits for #4, which changes the same round code. Before #13, by the owner's choice.
6. #15 Lo-fi effects that grow on deeper levels · needs #14 · decide first (which effects).
7. #13 The creature in multiplayer · needs #4 · design first (an OpenSpec change); after #14, by the
   owner's choice, and designed to work across levels.

## Decisions waiting on a person

None.

## Backlog

Not ordered. None.
