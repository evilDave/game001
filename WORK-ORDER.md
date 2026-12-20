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

1. #13 The creature in multiplayer · design first (an OpenSpec change) · designed to work across
   levels.
2. #19 Local admin password: just "admin" on localhost · decide first · how `admin` becomes the
   local password, and whether the lockout is off locally.
3. #15 Lo-fi effects that grow on deeper levels · decide first (which effects, and how strong on
   each level).
4. #23 Level 2: a third level · design first (an OpenSpec change) · the theme and what makes it
   stranger are the owner's choice. Its design can start now, but building it touches the level
   config with #13 and #15, so build after those or check them first.

## Decisions waiting on a person

None.

## Backlog

Not ordered. None.
