Issue: #2

# Proposal

## Why

The admin page's history is grouped by host: one row per host, which opens to list that host's
games. Guests appear only inside a host's games, so the owner cannot easily see who has been
visiting, how often, or with whom. The owner asked for this after the first live play test.

## What Changes

- **Guests send their browser's identifier when they join.** Hosts already send the random
  identifier each browser keeps when they start a game. Guests now send it too, and the history
  keeps it with each thing that happens to them in a game. It is erased with the rest of the
  history after seven days. A page from before this change sends none, and nothing else changes
  for it.
- **The history is one list of people, not of hosts.** Each person who hosted or visited a game
  is one row, recognised by their browser's identifier (or by name and address where there is
  none). The row shows their latest name and any others, their latest address, games hosted,
  games visited, rounds played and when they last played. It can be sorted by any of these.
- **Opening a person's row shows who they played with**: the hosts whose games they visited and
  the guests who visited theirs, with a count of games for each. The games they hosted are
  listed below that, as today.
- The won, abandoned and players hosted columns go: the list is kept simple, and a host's games
  still show every round's result.

## Capabilities

### Modified Capabilities

- `game-server-admin`: the history keeps each guest's browser identifier, and is shown one row
  per person instead of one row per host.

## Impact

- `shared/protocol.ts`, `src/net/`, `src/multiplayer/lobby.ts`, `src/multiplayer/identity.ts`:
  joining sends the browser's identifier.
- `server/index.ts`, `server/game.ts`, `server/registry.ts`, `server/history.ts`: the identifier
  is passed to the game and kept in the history's events (a new column, added to the existing
  table where it is missing).
- `shared/admin.ts`, `src/admin/history.ts`, `src/config/admin.ts`: the history view.
- `docs/design.md` row 35 and the README's description of the admin page.
- No change to the protocol version: an older page still joins, without an identifier.
