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

1. #3 Let several checkouts run the game at once · agent · first, so workers can each run their
   own copy of the game and its server for hand-over.
2. #6 Run the checks on pull requests · agent · small; gives every PR a check result before it is
   merged.
3. #2 Admin page: show visitors as well as hosts · decide first · how to tell visitors apart, and
   whether it needs its own OpenSpec change. Touches `server/history.ts`, which #4 may also touch.

## Decisions waiting on a person

- #4 Rejoining after a reload or a dropped connection · the owner, to agree the plan in
  `openspec/changes/add-rejoining/`. Once agreed, it moves to Ready for an agent.

## Backlog

Not ordered.

- #5 In-game panel for tweaking config values live · decide first (library choice)
