Issue: #13

# Proposal

## Why

The multiplayer plan left the creature out (`add-multiplayer` design.md, Non-Goals), so friends
always play without the game's only threat. Multiplayer now holds places through reloads (#4) and
moves on through the levels together (#14). The owner wants the creature back in multiplayer, on
the levels that have it.

## What Changes

- **The host picks whether a round has the creature**, as a player does alone. The start screen
  gets "Start a multiplayer game" and "Start without the creature". The host's end screen gets
  "Play again" and "Play again without the creature". The choice holds for the whole round, on
  every level, for everyone in the game. Guests take the host's choice.
- **One creature, shared by everyone.** The host's browser moves it, as it decides the round's
  other shared facts, and sends where it is to the guests. Every player sees and hears it where it
  is. Each player sees it on their own map, only on cells they have seen. It is on a level only if
  that level's config has the creature (Level 0 yes, Level 1 no), and it starts again with each
  level.
- **It hunts the nearest player it can see.** Once it has lost sight of everyone, it follows the
  trail of the last player it chased, as it does alone. A player who has released the mouse is
  still fair game, since nobody can pause. A player whose connection has dropped (away, place
  held) is ignored.
- **A caught player is out for the level.** They hear the caught crash and see "It caught you.",
  then wait on the screen of who is out, which now also shows who was caught. The others are told
  who was caught and no longer see them. A level ends when nobody is left inside. Caught players
  come back in, beside the host, with everyone else on the next level.
- **Endings count the caught.** On the last level, if some got out and the rest were caught,
  those out are told who it caught, with the score. If it catches everyone still inside and
  nobody has got out, the round is lost for everyone. A caught key holder's key passes on, as
  when a holder leaves the game.
- **Rejoining keeps the creature.** A host back after a reload finds the creature where it was. A
  caught player who comes back stays caught.
- **The admin's history records who was caught**, and rounds lost to the creature.
- **BREAKING (message protocol):** new round messages and fields. `PROTOCOL_VERSION` goes up, so
  pages open from before the deploy are told to reload. The admin history's round result gains
  fields, so the server is deployed with it.

## Capabilities

### New Capabilities

None. The behaviour belongs to the existing multiplayer capabilities.

### Modified Capabilities

- `multiplayer-round`:
  - "The multiplayer map" no longer says there is no creature.
  - "The round is won when everyone is out" and "Leaving someone behind ends the round" now count
    caught players.
  - "Playing again together" offers the choice of the creature.
  - "A returning player is back where they were" and "The host's round survives a reload" cover
    the creature and caught players.
  - New requirements: the creature in a multiplayer round, who it hunts, being caught, and
    everyone being caught.
- `multiplayer-session`: "Starting a multiplayer game" offers the choice of the creature.
- `game-server-admin`: "Game history" records caught players and rounds lost to the creature.

## Impact

- **Game:**
  - `src/creature.ts`: the creature's movement and choice of target move into a plain module
    with no rendering, so it can be tested, and the host can run it against every player's
    position. Single-player plays as before.
  - `src/escapeRound.ts`: a multiplayer round runs the creature on the host and draws the host's
    creature on guests. Each player's own browser decides when its player is caught.
  - `src/multiplayer/`: `referee.ts`, `roundState.ts`, `sharedRound.ts`, `ending.ts`,
    `outScreen.ts`, `hostRound.ts`, `roundMessages.ts` and `lobby.ts`, for being caught, the new
    endings, the creature's messages and the start choice.
  - `src/main.ts`, `index.html`: the new buttons, and wiring.
  - `src/config/multiplayer.ts`, `src/config/creature.ts`: texts, and how often the creature's
    position is sent.
- **Shared and server** (`shared/protocol.ts`, `shared/admin.ts`, `server/history.ts`): a new
  protocol version, and caught players in a round's result.
- **Admin page** (`src/admin/`): shows caught players and rounds lost to the creature.
- **Docs:** `docs/design.md` (decisions 25, 26, 30, 31, 33, 34 and 43 change, plus a new
  decision), and the specs on archive.
- **Dependencies:** none new.
