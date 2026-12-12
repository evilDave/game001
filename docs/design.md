# game001 design

The living design document for the game. It records what the game is, the decisions we have made
and why, and the questions still open. Update it whenever a decision is made or changed, so later
work does not contradict earlier choices. Larger design changes may also get an OpenSpec change
(see [CLAUDE.md](../CLAUDE.md)).

## Vision

A first-person exploration game set in our own take on the Backrooms. Most of what will make the
game interesting is level design. Early levels stay close to reality, simple and mundane, like an
ordinary empty office. Later levels become stranger, creepier and more complicated.

We draw on the shared Backrooms genre and its common ideas, but we do not copy any specific
existing Backrooms game: no copied levels, entities, characters, assets or distinctive designs.

## Background: the Backrooms

Reference notes on the source material. This is what the genre is, not what we have decided to
build.

The Backrooms began as a 2019 internet creepypasta and grew into a shared, community-built setting.
Many games use it (for example _Escape the Backrooms_, _Inside the Backrooms_), but no single game
owns it.

### Aesthetic

- **Level 0**, the classic first area, is an endless maze of empty office space: mono-yellow
  wallpaper, damp beige carpet, and fluorescent ceiling panels with a constant hum. The rooms are
  similar but never quite repeat, and the layout makes no architectural sense.
- **Liminal mood**: spaces that should have people in them but do not. Familiar yet slightly wrong,
  like being somewhere after hours.
- **Lo-fi look**: some games use found-footage or VHS camcorder effects, such as grain, chromatic
  aberration and a slight fish-eye lens.
- **Sound carries the mood**: the buzz of the lights, footsteps on carpet, long silences, and then
  a distant noise you cannot place.

### Common mechanics

- **First-person exploration.** The player "noclips" (falls through reality) into the Backrooms and
  wanders, usually without weapons.
- **Endless mazes**, often procedurally generated, so the layout cannot be memorised.
- **Levels.** Moving between levels happens through exits, odd doors or glitches. Each level has a
  theme, such as parking garages, flooded rooms, pipes or hotel corridors.
- **Entities.** Rare encounters that are avoided rather than fought: running, hiding or staying
  quiet. Long stretches with nothing happening build dread.
- **Light survival systems** in some games: almond water, stamina, sanity, a flashlight with a
  limited battery.
- **Finding a way out** is the goal in single-player games. Some games are co-op, with proximity
  voice chat.

## Decisions

| #   | Decision                                                                                            | Why                                                                                      |
| --- | --------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| 1   | First-person view.                                                                                  | Core to the genre.                                                                       |
| 2   | Our own take on the genre, not a copy of an existing game.                                          | Originality.                                                                             |
| 3   | Levels start close to reality and grow creepier, weirder and more complex as the game goes on.      | The dread builds gradually, and it gives us a natural order to develop in.               |
| 4   | Keep levels simple while the basic mechanics are built. Level design comes later, as the main work. | Get the foundations (view, movement, rendering, audio) right before investing in levels. |
| 5   | Sound: start with only a background room noise (the hum). Other sound effects come later.           | The hum matters most to the mood; anything more can wait.                                |
| 6   | Lighting: simple to begin with.                                                                     | Matches the "close to reality" start and keeps the first steps small.                    |

## Milestones

### 1. First render of Level 0 (in progress)

A very small Level 0 in the standard Backrooms look, seen in first person: one room, with a couple
of hallways off it leading to a second room in a couple of directions. Simple lighting and a room
hum. It should feel close to a normal, real room.

## Open questions

- Is the game mostly atmospheric exploration, or survival horror with threats and a way to lose?
- Several themed levels, or mainly variations on Level 0 at first?
- Procedurally generated layouts, hand-built ones, or a mix?
- Single-player only, or multiplayer later? (This affects the architecture early on.)
- Visual style: clean and modern, or lo-fi / VHS?
