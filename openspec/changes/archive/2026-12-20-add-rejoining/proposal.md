Issue: #4

# Proposal

## Why

In the first live play test, a guest who reloaded the page fell out of the game for good. They
had to get the code again, ask to join again, and wait for the host. If the host reloads, the
game ends for everyone. Phones and iPads drop out often: they switch networks, suspend pages in
the background, and reload them. The `add-multiplayer` plan left reconnecting out ("a dropped
guest asks to join again; a dropped host ends the game"). The owner now wants players who drop
out briefly to come straight back into the same game.

## What Changes

- **A player who drops out keeps their place for a while.** This covers a reload, a lost
  connection or a suspended page, for a guest or the host. The place is held for a configurable
  time, 5 minutes to start with (**Amended** 19 December 2026: was 60 seconds). The player keeps their name, colour, number, key and whether
  they are out. The others are told the player lost connection, and the player's figure stays
  where it was, sunk into the floor and flickering as if about to fade out.
- **Coming back in time puts the player straight back in, without asking the host.** This works
  after a reload, a closed tab or a closed browser (the browser remembers its place in the game,
  **Amended**: it was the tab) and after a dropped connection (the game retries by itself,
  showing "Reconnecting…"). A heartbeat finds a connection that has died quietly. The player is back where they were,
  with the round as the host knows it.
- **Not back in time means gone, as today.** A guest has left: the others are told and their
  key passes on as now. Coming back then asks the host again, with the code already filled in.
  A host's game ends for everyone, as today.
- **While the host is away, guests keep playing until they need the host.** That means looking
  closer at the key's object, walking into the crack, or bumping into someone. At that point the
  guest is held on a "Waiting for the host…" screen with a button to leave the game. When the
  host comes back, the host's round wins: every guest is refreshed from the host's state.
- **A host who reloads continues the same round.** The host's page keeps the round in that
  browser's storage as it changes: the map, the keys, who is out, the clock, and where the
  host stood. After a reload the round carries on.
- **Leaving on purpose is immediate.** The new "Leave game" button, or cancelling while waiting
  for the host, leaves at once with no place held.
- **The admin page shows a player who is away**, and can remove them or stop their game as
  before.
- **The host sees a list of the players** on the pause screen, each connected or away, inside
  with or without a key, or out, and the players asking to join. From it the host can kick or
  ban a guest (this game only), bring a guest to them, or go to a guest. (**Added** 19 December
  2026, at the owner's request after trying the first part.)
- **BREAKING (message protocol):** new messages and fields between the game and the server.
  `PROTOCOL_VERSION` goes up, so pages open from before the deploy are told to reload.

## Capabilities

### New Capabilities

None. The behaviour belongs to the three capabilities `add-multiplayer` introduces.

### Modified Capabilities

- `multiplayer-session`: "Guests leaving" and "The game ends when the host leaves" now hold a
  place before anyone counts as gone. New requirements cover:
  - rejoining after a reload or a dropped connection;
  - reconnecting by itself;
  - guests waiting for an away host;
  - leaving on purpose.
- `multiplayer-round`: "A dropped connection does not strand players" now applies once the held
  place has expired. A new requirement says a returning player is back where they were, with
  their key and whether they are out.
- `game-server-admin`: "See running games" shows away players, and "Remove a player" also covers
  a player who is away.

These capabilities were created by `add-multiplayer`, now archived, and `game-server-admin` was
since extended by `add-admin-visitors` (#2). This change's deltas apply to those agreed specs.

## Impact

- **Server** (`server/game.ts`, `server/index.ts`, `server/registry.ts`, `server/config.ts`):
  - held places are kept in the game object's storage, with an alarm for when they run out;
  - a new way to connect, with the place's secret;
  - a running game now includes one whose host is away.
- **Shared** (`shared/protocol.ts`): new messages for away, back, rejoining and leaving; the place
  secret on `started` and `accepted`; the hold time; a new protocol version.
- **Game:**
  - `src/net/`: retrying a lost connection;
  - `src/multiplayer/session.ts` and `lobby.ts`: rejoining, the heartbeat, the "Reconnecting…" and "Waiting for
    the host…" screens, and leaving on purpose;
  - `src/multiplayer/referee.ts`, `sharedRound.ts` and `roundState.ts`: restoring a round and
    holding a player's place;
  - `src/main.ts`: saving and restoring the host's round, and refreshing guests;
  - `src/config/multiplayer.ts`: texts and timings;
  - the host's list of players and its controls (new, on the pause screen).
- **Admin page** (`src/admin/`, `shared/admin.ts`): an away marker.
- **Docs:** `docs/design.md` (new decisions; decision 32's "leaving the page leaves the game"
  changes), `README.md` (multiplayer development), and the multiplayer specs on archive.
- **Dependencies:** none new.
