# Tasks

Each group ends in something that can be tried locally on the dev server (`npm start`). Use the
dev menu's **Start on** to go straight to Level 2.

**Before building:** check whether #13 (the creature in multiplayer) and #15 (lo-fi effects) have
merged. Rebase on whatever has. If #13 has not, agree with the owner whether to wait for it.
Level 2 works either way: without #13, multiplayer simply has no creature, as now.

**Order.** Group 1 adds Level 2 as an empty entry. Groups 2 to 5 are the generator features, each
off by default and tested to leave Levels 0 and 1 unchanged. Then the look and sound (6), the
objects and map settings (7), and the docs (8).

## 1. Level 2 as the last level

- [x] 1.1 Add `src/config/levels/level2.ts` (`LEVEL_2`, "Level 2", `creature: true`, no other
      changes yet) after `LEVEL_1` in `LEVELS`. Update tests that assume Level 1 is last. Raise
      `PROTOCOL_VERSION`. Verify `npm test`, and on the dev server that escaping Level 1 shows
      "Level 2" in the white and escaping Level 2 wins with three levels' times.

## 2. Shelving cells

- [x] 2.1 Add the `H` grid cell: parsed as a known cell, not floor. Add a parsing test. Verify
      `npm test`.
- [x] 2.2 Build `H` faces as shelving: `createShelvingTexture` from new theme settings
      (`shelving`: uprights, shelves, boxes, labels, noise), no wall wear on them, lit by the baked
      light. Leave them out of the crack's wall faces. Draw them as walls on the map. Verify on a
      hand-written test map in the dev menu: shelving faces look right, the crack never lands on
      them, the creature walks round them.

## 3. Stack rooms

- [x] 3.1 Add the generation settings `shelving` (`roomShare`, `crossAisleEveryCells`,
      `minInnerCells`; Level 0 default: none) and place stack rooms by design.md decision 4,
      drawing no random numbers when it is off. Add tests over many seeds, alone and multiplayer:
      every floor cell reachable from the start; no `H` on a room's ring or outside a room; Levels
      0 and 1 generate the same grids as before for fixed seeds. Verify `npm test`.

## 4. Rooms that repeat

- [x] 4.1 Add `rooms.templates` (default 0) and build rooms from templates by design.md decision 5. The stack-room choice and row direction belong to the template. Add tests: with
      templates, every room's size is one of the templates', and rooms from one template have the
      same shelving; with 0, maps are unchanged. Verify `npm test`.

## 5. Doors to nowhere

- [x] 5.1 Add `doors.count` (default 0) and the generator's door placement by design.md decision
      6, listed beside the grid. Add tests: every door is on a floor cell's edge with `#` beyond,
      one per cell at most, none in a chair cell; with 0, maps are unchanged. Verify `npm test`.
- [x] 5.2 Build doors from the theme's `doors` settings, lit by the baked light. Looking closer at
      one gives its line ("It's locked.", in config). Leave door faces out of the crack's wall
      faces. Keep doors off the map. Verify on the dev server: look closer at a door, and see over
      several rounds that the crack is never on a door.

## 6. Level 2's look and sound

- [x] 6.1 Add the wall kind `blockwork` and the floor kind `concrete`, with generated textures and
      theme settings. Set Level 2's walls, floor, ceiling, wear, narrow tube panels, colder light
      and dead share. Verify on Level 2, close up and across a room, and that Levels 0 and 1 are
      unchanged.
- [x] 6.2 Set Level 2's hum as a ventilation drone and its footsteps for concrete, in its theme.
      Add the clank (`src/audio/clank.ts`, `audio.clank` settings, silent by default), scheduled
      like the chime, only while in the level. Verify by ear on Level 2, and that Levels 0 and 1
      sound as before.

## 7. Objects and map settings

- [x] 7.1 Add Level 2's objects and lines (design.md decision 8). Verify by looking closer at each
      on Level 2.
- [x] 7.2 Set Level 2's map settings alone and multiplayer (design.md decision 10), and run the
      generator tests on them. Verify `npm test`. On the dev server, play Level 2 with the
      creature alone. In two browser profiles, play a multiplayer game from Level 1 on to Level 2
      together.

## 8. Docs

- [x] 8.1 Record Level 2 in docs/design.md: a new decision (the archive, shelving, rooms that
      repeat, doors, the creature, reasons). Update decision 43 ("Escaping the last level (Level
      2)"), decisions 5 and 13 where they list sounds and kinds, the milestones (Level 2) and the
      "Later" list. Verify it matches `specs/levels/spec.md`.
