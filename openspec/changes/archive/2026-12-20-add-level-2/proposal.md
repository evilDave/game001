Issue: #23

# Proposal

## Why

The game has two levels: Level 0, the office, and Level 1, the waiting rooms (decision 43).
Escaping Level 1 wins the round. Level design is the main work (decision 4), and each level should
be a little stranger than the last (decision 3). This change adds Level 2. Escaping Level 1 takes
the player on to it, and escaping Level 2 wins the round.

## What Changes

- **Level 2: the archive.** A basement records store below the waiting rooms. It has grey painted
  breeze-block walls, a bare concrete floor and grey ceiling tiles. Its light is cold and comes
  from narrow tube fittings, some of them dead. Its sound is a low ventilation drone instead of
  the fluorescent hum, and now and then a far-off metal clank, like a rolling shelf stopping. Its
  objects are its own: files, index cards, box lids, a bunch of keys, a dead torch, a single shoe
  and a rubber stamp, each with its own line.
- **Shelving turns rooms into aisles.** Most rooms are stack rooms: rows of steel shelving full of
  identical archive boxes, floor to ceiling, with aisles between them. Shelving fills whole grid
  cells and is solid, like walls. Every room keeps a clear way round its edge, so every cell
  stays reachable.
- **Rooms repeat.** The map is built from a few room shapes stamped again and again, each with
  the same size and the same shelving, so the player keeps thinking they have been here before.
- **Doors to nowhere.** Closed steel doors stand in plain walls here and there. None of them
  opens. Looking closer at one says it is locked.
- **The creature is back** on Level 2 (Level 0 has it, Level 1 does not). "Play without the
  creature" still holds for the whole round.
- **The same goal**: a disguised key among Level 2's objects, then the crack of light, which
  never appears on shelving or on a door.
- **Level 2 is the last level**, so escaping it wins and the win screen shows three levels'
  times. Multiplayer moves on from Level 1 to Level 2 together, as from Level 0 to Level 1.
- **Lo-fi effects are left to #15**, which sets each level's effects. When #15 lands, Level 2
  gets its settings like the other levels.
- **BREAKING (multiplayer):** guests generate the map from the host's seed and settings, and
  Level 2 needs the new generator. So `PROTOCOL_VERSION` goes up, and pages open from before the
  deploy are told to reload.

## Capabilities

### New Capabilities

None. Level 2 belongs to the existing `levels` capability.

### Modified Capabilities

- `levels`:
  - "A round goes through the levels in order": Level 2 is now the last.
  - "One clock across the levels": the win screen's example covers three levels.
  - "Which levels have the creature": Level 2 has it.
  - New requirements: Level 2 is the archive; shelving is solid and never blocks the way; rooms
    that repeat; doors to nowhere.
- `multiplayer-round`: "One clock for the round": the example of a round across levels covers
  three levels.

## Impact

- **Config:** `src/config/levels/level2.ts` (new), `src/config/levels/index.ts`;
  `src/config/theme.ts` (wall kind `blockwork`, floor kind `concrete`, the shelving's look, the
  doors' look, the clank); `src/config/generation.ts` (stack rooms, room templates, doors; all off
  by default, so Levels 0 and 1 generate the same maps as now).
- **Level building:** `src/level/` (a shelving grid cell, room templates, stack rooms and doors in
  the generator; building shelving and doors; the crack's wall choice); `src/textures.ts`
  (blockwork, concrete, shelving).
- **Audio:** `src/audio/` (the clank, and a level's far-off sound chosen by its theme).
- **Round:** `src/escapeRound.ts` (looking closer at a door).
- **Shared:** `shared/protocol.ts` (`PROTOCOL_VERSION`).
- **Tests:** generator tests over many seeds; tests that assume Level 1 is the last.
- **Docs:** `docs/design.md` (decision 43 updated, a new decision for Level 2, milestones and
  the "Later" list).
- **Work in flight:** #13 (the creature in multiplayer) changes the round code and also raises
  `PROTOCOL_VERSION`. #15 (lo-fi effects) adds effect settings to each level's entry. Whichever
  lands first, the other rebases onto it. Level 2's config entry is new, so the overlap is small.
- **Dependencies:** none new.
