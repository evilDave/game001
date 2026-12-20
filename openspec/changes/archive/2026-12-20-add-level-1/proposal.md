Issue: #14

# Proposal

## Why

The game has one level. A round ends at the crack of light on Level 0. Decision 37 makes a second
level the next piece of level design: escaping Level 0 takes the player on to Level 1, which has a
theme of its own and is a little stranger (decision 3). Moving between levels turns single rounds
into a journey. It is a core idea of the genre. It is also the groundwork for every later level
and for #15's lo-fi effects, which differ by level.

## What Changes

- **A round goes through the levels in order.** Escaping Level 0 no longer ends the round. The
  pull into the light (decision 29) runs as now, and while the screen is white a short title
  ("Level 1") shows. Then the white fades away, and the player stands at Level 1's start, on a
  freshly generated map. Escaping the last level (Level 1 for now) wins the round.
- **One clock for the whole round.** The clock runs on across levels. The win screen shows the
  total time and, under it, each level's time. Play again always starts at Level 0.
- **Level 1: the waiting rooms.** An endless public waiting area. Pale institutional green paint
  with a darker band at waist height, speckled grey lino, white ceiling tiles, and cooler light
  with some panels dead. Its sound is its own hum and, now and then, a far-off chime of a number
  being called. It has its own objects (paper cups, number tickets, magazines, a clipboard, a
  lost umbrella), and one of them is the disguised key. Solid rows of joined plastic chairs
  stand in its rooms, some facing blank walls.
- **Same goal on every level.** Find the disguised key, then the crack of light.
- **No creature on Level 1.** Level 0 keeps it. Which levels have the creature is set in each
  level's config. "Play without the creature" still applies to Level 0, and the choice holds
  for the whole round.
- **Multiplayer moves on together.** When everyone is out of Level 0, the whole game goes on to
  Level 1, on a fresh map from the host's seed. Everyone appears beside the host at its start.
  Abandoning someone still ends the round, on any level. A player who joins or comes back lands
  on the level the game is on.
- **Each level is described in config.** One list of levels, in order, in `src/config/levels.ts`.
  Each entry has a name, changes to the default theme (look and sound), changes to the map
  settings for single-player and for multiplayer, and whether the creature is there. Later
  levels are added the same way, and #15 adds lo-fi effects to the theme.
- **The theme really changes per level.** Today the materials, the hum and the objects are built
  once from `DEFAULT_THEME`. They will be built from the current level's theme instead.
- **The dev menu** can start a round on any level, and tune each level's config.
- **BREAKING (multiplayer round messages):** the map description in `welcome` (and in the host's
  saved round) now carries the level, and the round's state carries the times of the levels
  already finished. The host sends `welcome` to every guest again to move the game on to the next
  level. Round messages pass through the server unread, but every player must run the same
  version, so `PROTOCOL_VERSION` goes up.

## Capabilities

### New Capabilities

- `levels`: a round played through levels in order; moving from one to the next; one clock with
  each level's time; each level's own theme, map and creature; describing a level in config.

### Modified Capabilities

- `multiplayer-round`:
  - "The multiplayer map" now applies to each level's map.
  - "One clock for the round" runs across levels.
  - "The round is won when everyone is out" now applies on the last level. On earlier levels,
    everyone being out moves the game on.
  - "Joining players appear next to the host" now applies on whichever level the game is on.

## Impact

- **Config:** new `src/config/levels.ts`; `src/config/theme.ts` (new texture kinds, the chairs, the
  chime, dead panels); `src/config/generation.ts` (chair rows, dead panels); `src/config/game.ts`
  and `src/config/escape.ts` (texts, the title's timing).
- **Level building:** `src/level/` (the generator places chairs and dead panels; the grid gets new
  cells; chairs are built and collide); `src/textures.ts` (painted wall, lino).
- **Round flow:** `src/main.ts`, `src/escapeRound.ts`, `src/intoTheLight.ts` (moving on instead of
  ending; rebuilding materials, hum and objects from the level's theme; per-level times).
- **Audio:** `src/audio/` (the chime; the hum takes each level's settings). #12 is adding sound
  effects in `src/audio/` at the same time.
- **Multiplayer:** `shared/protocol.ts`, `src/multiplayer/sharedRound.ts`, `referee.ts`,
  `roundState.ts`, `hostRound.ts`, `ending.ts`. #4 (rejoining) changed these and has merged. Its
  saved host round and its refresh carry the level too.
- **Dev menu:** `src/level/maps.ts`, `src/dev/` (starting level, each level's config).
- **Docs:** `docs/design.md` (decisions on levels, Level 1, moving on).
