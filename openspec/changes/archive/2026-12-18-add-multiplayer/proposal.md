# Proposal

## Why

The game is single-player only. We want friends to be able to play a round together: one person
starts a game, invites the others, and they search the same maze at the same time. This is the
first step; more multiplayer features will follow, so the groundwork (a server, a way to connect,
a way to keep players in step) should be simple now and able to grow.

## What Changes

- A new multiplayer mode beside the existing game. Single-player stays exactly as it is and still
  works with no server.
- Every multiplayer player gives a name.
- **Start and invite:** a player starts a multiplayer game and becomes its host. The game gets an
  invite code of five short words and a link that carries the code.
- **Join with approval:** a friend enters the code (or opens the link) and their name. The host
  sees "Sam wants to join" and answers yes or no without leaving play. An accepted player appears
  next to the host. Up to 8 players.
- **A shared round:** everyone is in the same generated map with the same objects, key and exit.
  The multiplayer map is about half the size of the standard one, with at most 20 rooms. There is
  no creature in multiplayer for now.
- **Seeing each other:** other players show as a simple generated figure with their name above
  it, and as a dot on the map.
- **No pausing:** Esc only releases your own mouse; the round carries on for everyone.
- **New key and escape rules:** when anyone finds the key, the crack of light opens and everyone
  can see it. Only a player holding a key can go through. A key holder gives a copy to another
  player by bumping into them. The aim is for everyone to get out. If the last key holder leaves
  while someone inside has no key, the round ends with that player abandoned ("You abandoned
  John. But at least you survived, yay.") and a score such as 3 of 4.
- **A game server**, which the project has not had before. It creates games and codes, passes
  messages between the players of a game, and enforces who may be in it. The host's browser
  decides the shared facts of the round; the server knows nothing about maps or rules.
- **An admin page** for the owner: see every running game with its players' names and network
  addresses, stop a game, remove a player, block an address, stop new games being started, and
  read a
  seven-day history of games grouped by host: who joined and left, and how each round ended.
- **Hosting moves** from GitHub Pages to a host that can run the server (Cloudflare, see
  design.md), deployed from GitHub Actions by a manual trigger that deploys the latest `main`.

Not in this change: the creature in multiplayer (the host will choose, in a later change), voice
or text chat, direct browser-to-browser connections, accounts, and carrying on after the host
leaves.

## Capabilities

### New Capabilities

- `multiplayer-session`: names, starting a multiplayer game, invite codes and links, asking to
  join, the host's approval, the player limit, and what happens when players or the host leave.
- `multiplayer-round`: how a round plays when shared: the same world for everyone, the
  multiplayer map, seeing other players, no pausing, the shared clock, finding and copying the
  key, the exit, and the endings.
- `game-server-admin`: the owner's view and controls: running games, stopping a game, removing a
  player, blocking an address, stopping new games, the game history grouped by host, and how long it is kept.

### Modified Capabilities

None. There are no specs yet; the single-player game is recorded in `docs/design.md` and its
behaviour does not change.

## Impact

- **New code:** a server (its own folder and build), a networking layer in the game, message
  definitions shared by both, start and join screens, other players' figures, the admin page.
- **Changed code:** `src/main.ts` (start screen, starting a round from a seed sent by the host),
  `src/escapeRound.ts` (key and exit rules decided by the host; the exit's wall no longer drawn
  from the round's own random numbers), `src/minimap.ts` (other players), `src/config/` (new
  multiplayer settings, a multiplayer map preset, new texts), `index.html`, `src/style.css`.
- **Deployment:** `.github/workflows/deploy.yml` deploys to the new host. A hosting account,
  deploy credentials and an admin password must be created by the owner and stored as secrets.
- **Dependencies (confirmed by the owner):** the host's deploy and local
  development tool and its type definitions, as dev dependencies. No new runtime library in the
  game. The EFF short word list is included as data, with its credit line.
- **Privacy:** the server sees players' names and network addresses. They are kept in the
  game history for seven days (configurable), and longer only for blocked addresses.
- **docs/design.md:** gains the multiplayer decisions as they are built; the open question
  "single-player only, or multiplayer later?" is answered.
