# Tasks

Each group ends in something that can be tried locally on the dev server (`npm start`). Use the
dev menu's **Start on** (group 2) to go straight to Level 1.

**Order.** #4 (rejoining) has merged, and this branch is rebased on it. Groups 1 and 2 come first. They change nothing a player can see. Then Level 1's look (3), its
chairs (4) and its sound (5), then moving on alone (6) and together (7). Group 8 is last.

## 1. Levels in config, and the theme used per level

- [x] 1.1 Add `src/config/levels/` (`level0.ts`, `level1.ts`, `index.ts` exporting `LEVELS`) with
      `LevelConfig` as in design.md decision 2. Level 1 starts as an empty change with
      `creature: false`. Make a level's object kinds replace the default's whole. Add tests that
      merging Level 0's entry gives exactly `DEFAULT_THEME` and `GENERATION_CONFIG`, and that a
      level's `kinds` replace rather than add. Verify `npm test`.
- [x] 1.2 Build the materials, the objects and the hum from the current level's theme: materials
      per theme, kept for the page's life; the round's `PropFactory` per theme; and `RoomHum`
      taking new settings at a level's start. Verify that Level 0 looks and sounds as before (side
      by side with `main` on another port), and that a colour changed in Level 1's entry does not
      change Level 0.
- [x] 1.3 Record decision 2's config shape in docs/design.md (a new row, and decision 13
      updated). Verify it matches `specs/levels/spec.md`, "A level is described in config".

## 2. Rounds through the levels, and the dev menu

- [x] 2.1 Make a round know its level: build each level from its own generation settings (alone or
      multiplayer), its theme and its creature flag, together with the dev menu's map choice.
      Add a test that each level's settings are its changes over the right defaults. Verify with
      `npm test`.
- [x] 2.2 Add **Start on** to the dev menu's map picker, from the next round. Show each level's
      entry in "All settings". Verify that starting on Level 1 builds a map from Level 1's
      settings with no creature, and that a change to Level 1's entry shows the next time it is
      built.

## 3. Level 1's look

- [x] 3.1 Give walls a kind: `wallpaper` (as now) or `paint`, with the band, the rail, the noise,
      and a texture spanning floor to ceiling. Give floors a kind: `carpet` (as now) or `lino`,
      with tiles, seams and speckles. Set Level 1's paint, lino, ceiling and wear colours. Verify
      on Level 1, close up and from across a room, and that Level 0 is unchanged.
- [x] 3.2 Add the dead panel: the `d` grid cell (parsed, built dark, casting no light), the
      theme's `deadPanel` colour, and the generator's `lights.deadShare` (Level 0: 0). Add tests
      that `d` parses as floor with no light, and that Level 0's settings make no `d`. Verify
      `npm test`, and dark panels on Level 1.
- [x] 3.3 Set Level 1's cooler light, its map settings (more mid-sized rooms, fewer and smaller
      open areas, alone and multiplayer), and its objects (paper cups, number tickets, magazines,
      a clipboard, a lost umbrella, a single glove, each with its line). Run the generator tests
      with Level 1's settings too. Verify `npm test`, and look closer at each object on Level 1.
- [x] 3.4 Record Level 1's look in docs/design.md. Verify it matches `specs/levels/spec.md`,
      "Level 1 is the waiting rooms".

## 4. Chairs

- [x] 4.1 Add `furniture` (rows of chairs) to `LevelDefinition` and `Level`. Make the generator
      place rows by design.md decision 5, from new `chairs` generation settings (Level 0: none).
      Add tests over many seeds, alone and multiplayer: every floor cell is still reachable, rows
      stand only on room cell edges with a wall behind, and none stands in an opening. Verify
      `npm test`.
- [x] 4.2 Build each row from the theme's `chairs` settings, lit by the baked light, with one
      collider per row that also stops the "look closer" ray. Keep objects out of rows. Verify on
      Level 1: walking into a row stops the player from both sides, rows facing the wall are
      there, no object sits inside a row, and building a map is still fast (time it, as
      decision 23).
- [x] 4.3 Record the chairs in docs/design.md. Verify it matches `specs/levels/spec.md`, "Chairs
      are solid and never block the way".

## 5. Level 1's sound

- [x] 5.1 Set Level 1's hum (50 Hz, more air, less buzz). Verify by ear that it differs from
      Level 0's, and that Level 0's is unchanged.
- [x] 5.2 Add the chime (`audio.chime` in the theme, Level 0: silent), generated in code, played at
      random intervals, quiet and muffled, from no particular direction, pausing with the hum.
      Add it to the dev menu's tunables if it fits there. Verify by ear on Level 1, and that it
      stops when the game is paused or the level ends.
- [x] 5.3 Record Level 1's sound in docs/design.md (decision 5's list of sounds too). Verify it
      matches the spec.

## 6. Moving on, alone

- [x] 6.1 On escaping a level that is not the last, record its time, show the next level's name in
      the white (`ESCAPE_CONFIG.nextLevel`), build and start the next level behind it, then fade
      the white away with the player in control and the clock running on. Keep the mouse
      captured, and let the tune play out. Verify by escaping Level 0: the title shows, Level 1
      appears with no key, and there is no creature. Also escape with Esc pressed during the pull,
      and arrive at the pause screen.
- [x] 6.2 On the last level, show the win screen with the total and each level's time
      (`GAME_CONFIG.text.levelTimes`). Make Play again start at Level 0, with the choice of
      creature holding for the whole round. Add a test for the times line's formatting. Verify
      by playing through both levels, and that being caught on Level 0 shows "It caught you."
- [x] 6.3 Time building Level 1 during the white, on a phone too. If it runs past the title, make
      the next level's materials ahead of time (design.md, Risks). Verify no visible stutter.
- [x] 6.4 Record moving between levels in docs/design.md: a new row, and decisions 17, 18, 29 and
      30 updated where they say escaping ends the round. Verify it matches `specs/levels/spec.md`.

## 7. Moving on, together

- [x] 7.1 Add the level to `SeededMap` and the finished levels' times to `RoundSnapshot`, and
      raise `PROTOCOL_VERSION`. Make `loadHostRound` accept only saved rounds that have both.
      Make the referee report everyone out of a level that is not the last as moving on, not
      `won`. Add referee tests: all out of Level 0 moves on, all out of Level 1 wins, abandonment
      ends on either. Verify `npm test`.
- [x] 7.2 On the host, move the game on: a new seed, the next level built, and `welcome` to every
      guest with a spot beside the host. On every player, show the white and the title, finishing
      a pull first if one is under way. Verify with three windows (host, guest, guest): all reach
      Level 1 together, those who waited click once to enter, and the end screen after Level 1
      shows each level's time to all.
- [x] 7.3 Check joining and rejoining across levels: accept a player while the game is on Level 1,
      reload a guest on Level 1, and reload the host on Level 1. Verify each lands on Level 1.
- [x] 7.4 Record moving on together in docs/design.md (decisions 33 and 34 updated). Verify it
      matches `specs/multiplayer-round/spec.md`.

## 8. Whole check

- [x] 8.1 Play the scenarios of both delta specs locally, alone (mouse and touch) and with three
      windows, and note anything that differs.
- [x] 8.2 Run `npm run lint`, `npm run typecheck`, `npm run format:check`, `npm test` and
      `npx openspec validate add-level-1 --strict`. Verify all pass.

## Workflow follow-up

- Archive this change in the same commit that ships it (the way of working, step 4), after
  `add-rejoining` is archived, so this change's `multiplayer-round` deltas apply on top of its own.
