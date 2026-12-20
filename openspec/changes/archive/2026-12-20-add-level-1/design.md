# Design

## Context

See proposal.md for why. What the code does today:

- **One level, one round.** `main.ts` makes a map (`mapById(dev.mapId).make`, or a host's
  `SeededMap`), parses it (`parseLevel`), builds it (`buildLevel`) and starts the `EscapeRound` on
  it. Escaping calls `onEscape`, which shows the win screen (single-player) or the out screen
  (multiplayer).
- **Themes exist but are not used per level.** `LevelDefinition.theme` is merged over
  `DEFAULT_THEME` into `Level.theme`, and the baked lighting and the crack read it. But
  `LevelMaterials` (the wallpaper, carpet, ceiling and wear textures), `RoomHum` and the round's
  `PropFactory` are all made once in `main.ts` from `DEFAULT_THEME`. Every level would look and
  sound like Level 0.
- **Maps are grid data** (decision 9): walls, floor, lit floor, the start. Objects on the floor
  are walk-through. Only the walls collide. Sight lines (`sight.ts`) and walking distances work
  on the grid.
- **Multiplayer** (decisions 31 to 34): the host's browser sends each guest a `welcome` round
  message with the `SeededMap`, the clock, where to stand and the round's state. Sending
  `welcome` to every guest is also how Play again starts the next round. The round's state ends
  as `won` when everyone is out, or `abandoned`.
- **#4 (rejoining, merged, decisions 40 and 41)** added to the same code:
  - `welcome` with `refresh`, sent to a guest who comes back, and to every guest when the host
    comes back. A guest who already has the same map built keeps their world.
  - The host's round saved in `localStorage` (`SavedHostRound`: the map, the start time, the
    round's snapshot, the host's pose).
  - The host's `teleport` of a guest.

The owner's decisions, from the conversation of 20 December 2026:

- Level 1 is the waiting rooms;
- its goal is the same: find the key, then the crack;
- there is no creature on Level 1;
- a shared game moves on together, once everyone is out;
- a brief "Level 1" title shows in the white on the way;
- one clock, and the win screen shows the total and each level's time;
- Level 1 has its own map settings;
- solid rows of chairs, placed by the generator.

## Goals / Non-Goals

**Goals:**

- Adding a level later means adding one config entry (and any new look it needs), with no change
  to the round flow.
- Moving on feels like part of the pull into the light, not a loading screen.
- Level 0 looks, sounds and plays exactly as now.

**Non-Goals:**

- More than two levels. The list allows them, but only Level 1 is designed here.
- A goal of Level 1's own, or a creature of its own.
- Lo-fi camera effects. They are #15, which adds them to the theme this change sets up.
- Flickering lights. Light is baked (decision 23), so a flicker would light nothing around it.
  Level 1 has dead panels instead.
- Going back to an earlier level, or keeping progress between visits. Every round starts at
  Level 0.
- Chairs on the small or large map.

## Decisions

### 1. A round runs through the levels

A **round** is still everything from Play to the end screen: one clock and one ending. A round is
now played through the **levels** in order, each on its own freshly generated map. The existing
specs and texts keep their meaning ("one clock for the round", "the round ends"), and only
"escaped" changes: from an earlier level it moves the player on. Escaping the last level wins.

Alternative: call each level a round and the whole a "run". That would change the meaning of
every multiplayer requirement and of the admin history's "rounds played", for no gain. The
admin's history goes on counting one round per Play or Play again.

### 2. A level is one entry in `src/config/levels/`

```ts
interface LevelConfig {
  /** Shown as the title on the way in, and beside its time on the win screen. */
  name: string; // 'Level 1'
  /** Changes to DEFAULT_THEME: the level's look and sound. */
  theme: DeepPartial<LevelTheme>;
  /** Changes to GENERATION_CONFIG and to MULTIPLAYER_GENERATION_CONFIG: the level's maps. */
  generation: DeepPartial<GenerationConfig>;
  multiplayerGeneration: DeepPartial<GenerationConfig>;
  /** Whether the creature is on this level (decision 30's choice can still leave it out). */
  creature: boolean;
}
```

One file per level (`level0.ts`, `level1.ts`), and `index.ts` exports `LEVELS`, in order. A
level's number is its place in the list. Level 0's entry changes nothing, so `DEFAULT_THEME` and
`GENERATION_CONFIG` stay Level 0's values and the defaults for later levels. A level's
multiplayer map starts from `MULTIPLAYER_GENERATION_CONFIG`, not from its own single-player
settings, so the multiplayer size limits hold unless a level changes them itself.

The theme's object kinds (`props.kinds`) are a level's whole set, not added to Level 0's.
`deepMerge` merges records, so the level's `kinds` replace the default's whole. Level 1 has no
mugs or staplers.

Alternatives: one big `levels.ts` would be hundreds of lines, since Level 1's theme overrides
textures, objects and chairs. Making `LevelConfig` hold a full theme, not changes to the default,
would copy every value of Level 0 into Level 1. A tuning of the defaults then would no longer
reach it.

### 3. The current level's theme is used for everything

`LevelMaterials` is made per level theme, the first time a level is built, and kept for the page's
life, so Play again does not generate the textures again. `RoomHum` takes the level's hum
settings when the level starts. It is silent across the change anyway, because the hum fades out
during the pull. The round's `PropFactory` is made per theme too. The crack, the lighting and the
key's glitch already read the level's theme.

### 4. New pieces of look and sound, all in the theme

Level 0 leaves every one of these off, or keeps its current kind:

- **Walls** have a kind. Level 0's is the wallpaper generator, as now. Level 1's is `paint`: a flat
  colour with fine noise, a darker band from the floor to waist height, and a thin rail line on
  top of the band. The paint texture spans floor to ceiling once and repeats only along the
  wall. The wall wear (decision 14) still lies over it, with Level 1's own colours.
- **Floor** has a kind. Level 0's is carpet, as now. Level 1's is `lino`: square tiles with thin
  seams and speckles. It reuses the carpet's mottling and fleck drawing, with other colours.
- **The ceiling** is the same generator, in Level 1's off-white with a grey grid.
- **Dead panels:** a new grid cell, `d`, is floor with a dead ceiling light. The panel is drawn
  in the theme's `deadPanel` colour and casts no light. The generator turns a share of the lights
  dead (`lights.deadShare`). Level 0's share is 0.
- **The chime:** `audio.chime`, a soft two-note chime (like a queue system calling a number) that
  comes from no particular direction and sounds far off: quiet, muffled, with a long tail. It
  plays at random intervals between two settings, and on Level 0 its volume is 0. It is
  generated in code (decision 7).
- **Level 1's hum** is its own setting of the same hum, at 50 Hz with more air and less buzz.
- **Objects:** paper cups, number tickets, magazines, a clipboard, a lost umbrella, a single
  glove. Each is built from boxes and cylinders, as now.

### 5. Chairs: rows along room walls, listed with the grid

A `LevelDefinition` gains `chairRows`: a list of chair rows, one cell's length each. Each row has the cell it is in, the
cell edge it stands along, its number of seats, and whether it faces into the room or turned to
face the wall. Rows go in a list rather than in grid characters because a row sits on a cell's
edge and has a direction, which one character per cell cannot say cleanly. Hand-written maps can
list rows too.

The generator places rows only in rooms (not corridors or open areas), only along an edge with a
wall behind it, and never in a corridor's opening. A share of rows faces the wall
(`chairs.facingWallShare`). The opening and corridor widths stay at least 2 m. A room loses at
most a row's depth on each side, so every floor cell stays reachable. Tests check both over many
seeds.

Each row is built from the theme's `chairs` settings (seat size, spacing, colours, height) and
lit by the baked light like the objects. One invisible box per row collides, like the walls. It
also stops the "look closer" ray. Objects are not placed in a row's footprint. Chairs are low, so
they do not block sight lines, the key's sounds or the map.

### 6. Moving on, alone

When the player escapes a level that is not the last:

1. The pull runs as now, and the clock stops as now. The level's time is recorded.
2. While the screen is fully white, the next level's name shows in the middle of the white for
   `ESCAPE_CONFIG.nextLevel.titleSeconds`, and fades out. Meanwhile the next level is made, built
   and started with a fresh seed, with the player at its start. The escape tune plays on to its
   end.
3. The white fades away (as it does before the win screen today), and the player is in control.
   The clock runs again, from the total so far.

The mouse stays captured. A player who pressed Esc during the pull arrives at the pause screen.
On the last level, escaping shows the win screen, "Well done, you escaped in m:ss.", with a
second line listing each level's time (`GAME_CONFIG.text.levelTimes`). Being caught shows "It
caught you." as now, with no times. Play again always starts at Level 0.

### 7. Moving on, together

On the host, the referee no longer ends the round as `won` when everyone is out of a level that is
not the last. It sends a `level-over` event instead (with the round's time, from which every
browser records the level's time), and `main.ts` moves the game on:

- The host picks a new seed and builds the next level. It sends `welcome` to every guest, with the
  level number, the map, the clock, the round's fresh state, the finished levels' times, and a
  spot beside the host at the level's start, as Play again does.
- Every player shows the white and the title, then fades into the level. A player still being
  pulled finishes the pull first. Others are on the out screen with the mouse released, so they
  arrive at the pause screen and click once to enter, as after Play again.
- The clock runs on in real time across the change (decision 33).
- A player the host accepts on a later level appears beside the host on that level, as now.
- Abandoning someone ends the round on any level. On the last level, everyone out is `won`, with
  each level's time under the total.

The level number goes into `SeededMap` (seed, settings and now level), and the finished levels'
times go into `RoundSnapshot`. Both already travel in `welcome`, in its refresh, and in #4's
`SavedHostRound`. So a host who reloads continues on the same level, a returning guest is put
back on it, and "the same map already built" (refresh) compares the level too. Only the shape of
these changes, not the messages, but an older page would misread them, so `PROTOCOL_VERSION`
goes up. A teleport stays within the level the game is on.

### 8. The dev menu

The map picker gains **Start on**: Level 0 or Level 1, from the next round. The test maps take
the level's theme (and have no chairs). "All settings" shows each level's entry beside "Look and
sound", which stays the defaults every level starts from. A change to Level 1's entry shows the
next time Level 1 is built.

## Risks / Trade-offs

- **Building Level 1 during the white could stutter or run past the title.** Its textures are
  generated the first time, and the carpet-sized lino is large. → Time it. If it is slow, make
  the next level's materials while the player is still on the level before it.
- **#4 moved the multiplayer code.** It has merged and this branch is rebased on it. → Re-read
  `sharedRound.ts`, `referee.ts`, `hostRound.ts` and `main.ts`'s refresh handling before task
  group 7.
- **#12 adds sounds in `src/audio/` at the same time.** → The chime is a new file, and the hum's
  change is small. Rebase on whichever merges first.
- **Chairs could block a way through on some seed.** → The generator's rules (decision 5) and the
  reachability test over many seeds, as for walls today.
- **Players on slower phones could arrive later than others.** The host's state is the truth, and
  the clock is real time, so a late arrival only shortens that player's own look around. →
  Accepted.

## Migration Plan

No server change. `PROTOCOL_VERSION` goes up, so a page open from before the deploy is told to
reload, as before. Nothing is stored between visits that needs migrating. Rolling back is
reverting the commit.

## Notes for later work

- **#13, the creature in multiplayer:** whether a level has the creature is `LevelConfig.creature`
  (Level 0 yes, Level 1 no). A multiplayer creature must start and stop with each level, read
  that setting, and leave its random numbers out of a level without it, as `EscapeRound.start`
  does now. Per-level creature tuning, if wanted, belongs in `LevelConfig` beside it.
- **#15, lo-fi effects:** add them to `LevelTheme` (say `effects`), off in `DEFAULT_THEME`, and
  set them in `level1.ts`. They then switch with the level like everything else in the theme.

## Open Questions

- Level 1's exact colours, sizes, chair and object shapes, the chime's notes and how often it
  plays, and its map settings are set in play-testing. They are all config.
