# Design

## Context

See proposal.md for why. What the code does today:

- **Levels are config entries** (decision 43). `LEVELS` in `src/config/levels/` lists
  `LEVEL_0` and `LEVEL_1`. Each entry gives a name, changes to `DEFAULT_THEME`, changes to the
  single-player and multiplayer map settings, and whether the creature is on it. The last entry
  in the list is the last level. The move between levels, the clock, the win screen's times,
  multiplayer moving on together and the dev menu's **Start on** already work for any number of
  entries.
- **Maps are grid data** (decision 9): `#` wall, `.` floor, `L` lit floor, `d` floor under a dead
  panel, `S` the start. Rows of chairs are listed beside the grid (`chairRows`), because a row
  sits on a cell's edge. The walls, the baked lighting (decision 23), sight lines (`sight.ts`),
  walking distances, the creature and the map all work from `isFloor` on the grid.
- **The generator** (`src/level/generate.ts`) places open areas, then rooms, as rectangles. It
  joins them with L-shaped corridors and adds dead ends. It keeps only what is reachable, then
  places lights, dead panels and chairs. A feature that is turned off draws no random numbers, so
  turning it off leaves the maps exactly as before.
- **Wall and floor kinds:** walls are `wallpaper` or `paint`, floors are `carpet` or `lino`,
  each with its own generated texture. The ceiling is always tiles.
- **The crack** opens on one of `wallFaces`, every face between a floor cell and a non-floor
  cell, chosen at random.
- **The creature** is sized for a 2.7 m ceiling: about 4.5 m long, folded under it. It walks and
  sees on the grid and ignores chairs. Level 1 has chairs and no creature, so they never meet.
- **The far-off sound**: Level 1 has a `Chime`, scheduled every 25 to 70 s from the theme's
  `audio.chime`. Its volume is 0 (silent) by default.
- **#13** (the creature in multiplayer, in flight) uses `LevelConfig.creature` on each level in
  multiplayer too. **#15** (lo-fi effects, open) will add effect settings to each level's entry.

The owner's decisions, from the conversation of 20 December 2026 (recorded on #23):

- Level 2 is the archive, a basement records store;
- it is stranger through a furniture maze (shelving), rooms that repeat, and doors to nowhere;
- the creature is on Level 2;
- its goal is the same: find the key, then the crack;
- lo-fi effects are left to #15.

## Goals / Non-Goals

**Goals:**

- Level 2 is one more entry in `src/config/levels/`, with the new generator features and looks
  it needs turned on in that entry. Every new feature is off by default, so Levels 0 and 1 look,
  sound and generate exactly as now.
- Shelving never traps the player, the creature or a joining player, by construction, and tests
  over many seeds prove it.
- The creature, its sight, the baked light and the map need no new code for shelving.

**Non-Goals:**

- Hand-built sections (decision 8). Rooms that repeat come from the generator reusing a few room
  shapes, not from hand-made rooms.
- A lower ceiling. The creature is sized for 2.7 m, so Level 2 keeps 2.7 m.
- Objects on shelves. Objects stay on the floor (the owner chose the same goal).
- Doors that open, or anything behind them.
- Lo-fi effects (#15).
- Flickering or timed lights. Light is baked (decision 23).

## Decisions

### 1. Level 2 is one more entry, and the last

Add `src/config/levels/level2.ts` (`LEVEL_2`, name "Level 2", `creature: true`) to `LEVELS`
after `LEVEL_1`. Nothing in the round's code names the last level, so escaping Level 1 now moves
on, and escaping Level 2 wins. Tests and spec scenarios that name Level 1 as the last change to
Level 2.

### 2. The look: blockwork, concrete, tubes

- **Walls:** a new wall kind, `blockwork`. Painted breeze blocks (440 by 215 mm faces), laid in
  stretcher bond with recessed mortar joints, painted a flat mid grey. There is a slight unevenness
  per block and the generated noise as for paint. The existing wall wear (decision 14) runs over
  it, in darker grey grime.
- **Floor:** a new floor kind, `concrete`. Smooth sealed concrete in a cool grey, with large soft
  mottling, a few fine hairline cracks, and darker scuffed patches.
- **Ceiling:** the existing tiles, in a dull grey with darker pits.
- **Lights:** the existing panels, made long and narrow by the theme's `panel` size (about 0.15
  by 1.5 m), so they read as tube fittings. The light is colder and a little dimmer than Level 1,
  with more dead fittings (about 15%). The dark patches stay as the default. The owner did not
  pick "darker" as a feature, so it is not pushed further.

Alternative: caged bulkhead fittings, a new model. Narrow panels cost nothing and fit a basement.
Bulkheads can come later if play-testing wants them.

### 3. Shelving is a grid cell

Shelving is a new grid cell, `H`. It is **solid like a wall**: `isFloor` is false. So the player
collides with it, and sight lines, the creature (its walking, sight and start), walking distances
(the key's sound), the baked lighting and the map all treat it as wall, with no new code. Each
face of an `H` cell that borders floor is drawn as **the front of a stack of steel shelving**: grey
uprights, five shelves, and rows of identical buff archive boxes with small white labels, from
floor to ceiling. It comes from a generated texture (`createShelvingTexture`), lit by the baked
light like a wall.

- Stacks reach the ceiling, so treating them as walls for light and sight is true to what the
  player sees.
- **No wall wear** on shelving faces. **The crack never opens on a shelving face.** It is chosen
  only from wall faces against `#`.
- **On the map**, shelving is drawn like a wall.
- Parsing: `H` is a known cell, not floor. Hand-written levels may use it.

Alternative: shelving as furniture on cell edges, like the chairs. Real archive aisles are
narrower than 2 m, and edge furniture would allow that. But the creature, sight lines and the
baked light know nothing of edge furniture, so all three would need new code. Whole cells make
2 m aisles and 2 m deep double-sided stacks. That is roomy for an archive, but the creature fits
through and everything already works.

### 4. Stack rooms: rows across the room, a clear ring round it

After corridors, dead ends and the reachability pass, and before lights, the generator turns some
rooms into **stack rooms** (`shelving.roomShare`, a share of rooms, 0 to 1). In a stack room:

- **The ring stays clear.** The room's outer ring of cells (every cell on its edge) stays floor.
  Shelving goes only in the inner cells.
- **Rows run along the room's longer side** (either way, by chance, if the room is square). They
  are one cell thick, with a one-cell aisle between rows. The first row sits one cell in from the
  ring, so it is never against the room's wall, and every aisle opens onto the ring at both ends.
- **Cross-aisles:** a long row is broken by a one-cell gap every `shelving.crossAisleEveryCells`
  cells, so the aisles are not all long dead-end runs.
- **Small rooms:** a room whose inner part is narrower than `shelving.minInnerCells` gets no
  shelving.

**Why it is always passable:** every way into a room (a corridor, a dead end, a neighbouring
area) reaches a cell on its ring, the ring is all floor and joined up, and every aisle meets the
ring. So turning inner cells to shelving can never cut off a cell that was reachable. A test
walks every map's floor over many seeds, alone and multiplayer, and checks that every floor cell
is reachable from the start. It also checks that no `H` is on a room's ring or outside a room.

A corridor that crossed a room's middle before the shelving is not needed: the ring carries
anyone round.

Lights are placed after the shelving, so they fall in aisles and on the ring. Objects, the start
and joining players already use only floor cells.

### 5. Rooms that repeat: a few templates

A new setting, `rooms.templates`, is the number of room shapes (0, the default: every room picks
its own size, as now). When it is above 0, the generator first draws that many **templates**
before placing rooms. Each one has a width and a depth (between `rooms.minSizeCells` and
`maxSizeCells`) and, if it is a stack room, the direction of its rows. Every room then takes one
template at random. Stack rooms built from the same template get exactly the same shelving, so
rooms of the same shape look alike inside. Only their doorways, lights and objects differ.

The "is it a stack room" draw belongs to the template, not the room. So a template is always a
stack room or never one, and its copies match.

With templates, rooms are bigger (about 5 to 9 cells) and fewer. The value is 3 alone and 2 in
multiplayer, to be tuned in play-testing.

### 6. Doors to nowhere

A new setting, `doors.count`, is the number of doors on a map (0, the default). The generator
places each one on a **wall face of a floor cell**: a `#` beyond it, never shelving. Doors are
listed beside the grid, like chair rows (`doors: { col, row, side }[]`). The rules:

- at most one door per cell;
- never in a cell that already has a row of chairs (Level 2 has none, but the rule keeps the two
  features safe together).

A door is flat on the wall and blocks nothing, so it needs no rule to keep the way clear.

The door is **a plain grey steel door**, about 0.9 by 2.0 m, in a slightly darker frame. It has
a lever handle and a dull kick plate, and stands 2 to 3 cm proud of the wall. It is built from
boxes like the objects, lit by the baked light, and its look comes from the theme's `doors`. It
needs no collider: it is flat against a wall that already collides.

- **Looking closer** at a door within reach gives a line, as a decoy object does: "It's locked."
  The door stays.
- **The crack never opens on a wall face with a door**, so a door is never mistaken for the way
  out, or the way out for a door.
- Doors are **not on the map**.

### 7. Sound: a drone and a clank

- **The hum** becomes a ventilation drone through the existing hum settings: a low fundamental
  with little buzz, a lot of low-passed air and a slow wobble. No new code is expected. If the
  settings cannot make a drone, add one to the hum and say so first.
- **The clank** is a new far-off sound, like Level 1's chime, with its own `audio.clank` theme
  settings and the same scheduling: every 30 to 90 s, silent by default. It is a heavy, dull
  metal knock with a short rattle after it, like a rolling shelf stopping against another,
  muffled and echoing, from no particular direction. It is generated in code (decision 7), like
  the chime (`src/audio/clank.ts`), and plays only while the player is in the level.
- **Footsteps** on concrete: a little harder and drier than on carpet, through the existing
  footstep settings in Level 2's theme.

### 8. Objects

Level 2's object kinds replace the default's, as Level 1's do. Each has a line:

| Object        | Line                                                         |
| ------------- | ------------------------------------------------------------ |
| A file        | "A file. Every page in it is the same form."                 |
| An index card | "An index card. It says to see another card."                |
| A box lid     | "The lid of an archive box. The label says PENDING."         |
| Keys          | "A bunch of keys. None of them look like they fit anything." |
| A torch       | "A torch. The batteries are dead."                           |
| A shoe        | "One shoe, set down neatly."                                 |
| A stamp       | "A rubber stamp. It says RECEIVED."                          |

The bunch of keys can be the disguised key's object, like any other kind.

### 9. The creature on Level 2

`creature: true`. It needs no change. Shelving is wall to it, so it walks the aisles and the
rings and loses sight of the player round a stack. Aisles are 2 m wide, as corridors are. In
multiplayer, it is on Level 2 once #13 has landed. Until then multiplayer has no creature on any
level, as now.

### 10. Map settings

Alone, on the same 56 by 56 map: about 26 rooms of 5 to 9 cells, 3 templates, about 70% stack
rooms, 2 small open areas and about 12 doors. Multiplayer, on 40 by 40: at most 12 rooms, 2
templates, 1 open area and about 6 doors, inside "The multiplayer map" rule (at most 20 rooms).
All to be tuned in play-testing.

### 11. Multiplayer and the protocol

Moving on from Level 1 to Level 2 works as from Level 0 to Level 1. Guests generate the map from
the host's seed and settings, so a page running the old generator would build a different map, or
fail on `H`. `PROTOCOL_VERSION` goes up, so old pages are told to reload. #13 also raises it.
Whichever lands second takes the next number.

### 12. Lo-fi effects

Left to #15. When #15 lands, Level 2's entry gets its effect settings like the other levels. The
recommendation to #15 is a little stronger on Level 2 than on Level 1 (decision 38: the picture
wears thinner the deeper you go).

## Unconfirmed decisions (for the owner to check)

1. **Shelving fills whole cells and reaches the ceiling** (decision 3). Aisles are 2 m, wider than
   a real archive's, so that the creature, sight and the light need no new code.
2. **A clear ring round every stack room, and rows only inside it** (decision 4). This makes
   passing through certain, but no shelving stands against a room's walls.
3. **The look**: grey blockwork, concrete, grey tiles, narrow tube lights (decision 2).
4. **Doors say "It's locked."** when looked at closer (decision 6).
5. **The clank** as Level 2's far-off sound (decision 7).
6. **The objects and their lines** (decision 8).
7. **Map sizes and counts** (decision 10).

## Risks / Trade-offs

- **Repeated rooms might read as a bug** rather than as strange. → Only a few templates, with the
  doorways, lights and objects still varying. Tune the number in play-testing.
- **Shelving faces drawn from a texture look flat** up close. → The baked light and the texture's
  shading give some depth. If it looks flat in play-testing, add uprights and shelf edges as real
  geometry standing a few centimetres proud.
- **Doors might feel like a broken promise of an exit.** → That is the point (strangeness, false
  hope). The line on looking closer settles it quickly, and the crack never shares a wall face
  with one.
- **Rebasing on #13 and #15.** → Both touch nearby code (`escapeRound.ts`, the protocol version,
  the level entries). Before building, check whether they have merged and rebase. Otherwise agree
  with the owner whether to wait.
