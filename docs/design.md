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

| #   | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Why                                                                                                                                                                                                                                   |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | First-person view.                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Core to the genre.                                                                                                                                                                                                                    |
| 2   | Our own take on the genre, not a copy of an existing game.                                                                                                                                                                                                                                                                                                                                                                                                               | Originality.                                                                                                                                                                                                                          |
| 3   | Levels start close to reality and grow creepier, weirder and more complex as the game goes on.                                                                                                                                                                                                                                                                                                                                                                           | The dread builds gradually, and it gives us a natural order to develop in.                                                                                                                                                            |
| 4   | Keep levels simple while the basic mechanics are built. Level design comes later, as the main work.                                                                                                                                                                                                                                                                                                                                                                      | Get the foundations (view, movement, rendering, audio) right before investing in levels.                                                                                                                                              |
| 5   | Sound: start with only a background room noise (the hum). Other sound effects come later.                                                                                                                                                                                                                                                                                                                                                                                | The hum matters most to the mood; anything more can wait.                                                                                                                                                                             |
| 6   | Lighting: simple to begin with.                                                                                                                                                                                                                                                                                                                                                                                                                                          | Matches the "close to reality" start and keeps the first steps small.                                                                                                                                                                 |
| 7   | **Generated content over assets.** Textures, sounds and other content are generated in code by default. Hand-made assets (chosen sound effects, hand-drawn graphics) are mixed in where they add something generation cannot.                                                                                                                                                                                                                                            | No asset sourcing or licensing for the bulk of the content; variety comes cheaply; hand-made pieces are kept for where they matter.                                                                                                   |
| 8   | **Hybrid maps.** Layouts are mostly procedurally generated, not fully hand-mapped environments. Hand-built sections are inserted where needed, especially spaces key to a puzzle being solvable and fun.                                                                                                                                                                                                                                                                 | Generation gives scale and unpredictability; hand-built sections guarantee the parts that must be designed.                                                                                                                           |
| 9   | Levels are described as grid data (text rows of floor, wall, light and so on), which code turns into 3D.                                                                                                                                                                                                                                                                                                                                                                 | The same format can come from a generator or be written by hand, which suits the hybrid approach (7, 8).                                                                                                                              |
| 10  | Controls: WASD (and arrow keys) to walk, mouse to look. E looks closer at the object in the middle of the view (a small dot marks the middle). Clicking the page captures the mouse and starts audio; Esc releases it. Walls block the player. Walking only for now: no running, jumping or crouching.                                                                                                                                                                   | Standard first-person controls. Browsers only allow audio and mouse capture after a click, so one click does both.                                                                                                                    |
| 11  | Real-world scale: about 2.7 m ceilings, eye height about 1.6 m, a fast pace (6.9 m/s, about sprinting speed; raised from 1.8 to 2.3 m/s, then tripled, after play-testing).                                                                                                                                                                                                                                                                                              | Level 0 should feel like a real office before things get strange.                                                                                                                                                                     |
| 12  | Level 0's lights are all on and steady to begin with.                                                                                                                                                                                                                                                                                                                                                                                                                    | Close to reality first; flicker and dead lights are early candidates for "getting weirder".                                                                                                                                           |
| 13  | **Configuration, not magic numbers.** Every tunable value lives in typed TypeScript config under `src/config/`. Global settings (rendering, camera, player, controls) each have a file. A level's look and sound form a theme: `DEFAULT_THEME` holds the defaults, and each level can override any part of it. Texture-generation details count as config. An in-game panel for tweaking values live is planned for later.                                               | Tunable values are game balance, so they need one logical place to find and change them. Typed config catches mistakes at compile time. Per-level themes let later levels get stranger without code changes.                          |
| 14  | **Level 0 looks older than it is.** The walls carry generated wear, all kinds at equal strength: grime along the floor, dust under the ceiling, dust in inside corners, and scuffing on outer corners (water stains were tried and removed). The ceiling tiles and grid are a dark yellow, not grey, and the soft fill light is dimmer (0.245, down 30%), so the spaces between ceiling lights are gloomier.                                                             | A worn, neglected office feels more liminal than a clean one, while still being ordinary. Wear is generated in code (decision 7) and every value is in the theme (decision 13).                                                       |
| 15  | **A round has a goal: find the key, then escape.** About 15 ordinary office objects (mugs, paper, boxes, staplers, phones, binders, bins) lie on the floor. One of them, which looks just like the others, is secretly the key. Look at an object within reach and press E: a decoy gives a short line ("Just an old mug.") and stays; the key vanishes and a key icon appears in the corner, with no message.                                                           | Gives play a purpose while staying mundane. A disguised key makes the player search the space rather than spot something shiny.                                                                                                       |
| 16  | **Everything is random each round, with no placement rules.** The objects, which one is the key, and where the exit appears all change every game, anywhere on the map.                                                                                                                                                                                                                                                                                                  | The layout cannot be memorised, so every round is a fresh search.                                                                                                                                                                     |
| 17  | **The exit is a door-height crack of bright light, 1 cm wide,** on a random wall. There is no sign of it until the player has the key. It lights nothing around it. While walls hide it, a crisp copy of the line shows through them at a quarter of its brightness (an oval glow was tried first and replaced). The line never draws thinner than a minimum width on screen. Walking into it takes the player back to the start position and then shows the win screen. | Something quietly wrong in an ordinary wall. Seeing it through walls means the player is never totally lost once they have the key, even on bigger maps; a crisp, dim line is clearer than a glow and still reads as "behind a wall". |
| 18  | **Hidden timer and a simple escape screen.** The clock starts at the first click, runs only while the mouse is captured, and is never shown during play. Escaping shows "Well done, you escaped in m:ss." in the same style as the start screen, with a Play again button that starts a new round without reloading (the same click re-captures the mouse).                                                                                                              | Keeps the atmosphere free of on-screen clutter; the time gives a reason to play again.                                                                                                                                                |
| 19  | **Touch controls on any touch screen.** Entering the game by tap plays by touch; by click, with mouse and keyboard (so touch laptops can use either). The start screen says "Tap to enter" on phones and tablets and "Click or tap to enter" on devices with both.                                                                                                                                                                                                       | Lets the game be played on phones and tablets without taking anything away from desktop players.                                                                                                                                      |
| 20  | **Touch layout:** a transparent joystick fixed in the bottom-left corner walks (any push walks at full speed, in any direction); dragging anywhere else looks around; a transparent "Look closer" button appears bottom right while an object is in reach (the key icon moves above it); a pause button sits top right. Works in portrait and landscape.                                                                                                                 | The usual mobile first-person layout: left thumb walks, right thumb looks.                                                                                                                                                            |
| 21  | **Pausing and fullscreen on touch.** The pause button brings back the start screen, and the game also pauses by itself when the player switches apps or locks the phone; the timer does not run while paused. Tapping to enter goes fullscreen where the browser allows it (not on most iPhones).                                                                                                                                                                        | There is no Esc on a phone; pausing automatically keeps the timer fair. Fullscreen hides the browser's address bar where possible.                                                                                                    |

## Milestones

### 1. First render of Level 0 (built, being reviewed)

A very small Level 0 in the standard Backrooms look, seen in first person: one room, with a couple
of hallways off it leading to a second room in a couple of directions. Simple lighting and a room
hum. It should feel close to a normal, real room.

Agreed details: a central room with two hallways, each leading to its own separate room (three
rooms in total). The layout is hand-written grid data for now (decision 9). Textures (wallpaper,
carpet, ceiling tiles) and the hum are generated in code (decision 7).

### 2. Find the key and escape (built, being reviewed)

The first goal in Level 0 (decisions 15 to 18): search the scattered office objects for the
disguised key, find the crack of light that appears once you have it, and walk into it to escape.
The escape screen shows the time taken and offers Play again.

## Later

- An in-game panel for tweaking config values live while playing, to help with balancing.
  Probably needs a library (to be chosen together).

## Open questions

- Is the game mostly atmospheric exploration, or survival horror with threats and a way to lose?
  (So far: a search-and-escape goal with no threats and no way to lose.)
- Several themed levels, or mainly variations on Level 0 at first?
- Single-player only, or multiplayer later? (This affects the architecture early on.)
- Visual style: clean and modern, or lo-fi / VHS?
