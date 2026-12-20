# levels Specification

## Purpose

Describes how a round is played through the game's levels in order: how a player moves from one
level to the next, how the clock and the end screen cover them, and what each level brings of its
own.

## Requirements

### Requirement: A round goes through the levels in order

A round SHALL start at Level 0. Escaping a level that is not the last SHALL take the player on to
the next level, on a freshly generated map, instead of ending the round. Escaping the last level
SHALL win the round. Level 2 SHALL be the last level. Losing the round SHALL start it again at
Level 0.

#### Scenario: Escaping Level 0

- **WHEN** a player holding the key walks into the crack of light on Level 0
- **THEN** they are pulled into the light as before
- **AND** they arrive at the start of Level 1, with no key, and the round goes on

#### Scenario: Escaping Level 1

- **WHEN** a player holding the key walks into the crack of light on Level 1
- **THEN** they are pulled into the light, "Level 2" shows in the white
- **AND** they arrive at the start of Level 2, with no key, and the round goes on

#### Scenario: Escaping the last level

- **WHEN** a player holding the key walks into the crack of light on Level 2
- **THEN** they are pulled into the light and the won card shows

#### Scenario: Playing again

- **WHEN** the player presses Esc on the won card and chooses Play again
- **THEN** the new round starts at Level 0

#### Scenario: Caught alone

- **WHEN** the creature catches a player playing alone
- **THEN** a card says "You lost." and "It caught you."
- **AND** then "Level 0" shows in the white, and a new round starts on Level 0 with the clock
  from 0, with no click

### Requirement: Arriving on a level

While the screen is white at the end of the pull, the next level's name SHALL show briefly. The
white SHALL then fade away with the player standing at the new level's start, able to move. No
other screen or click SHALL come between the levels.

#### Scenario: Title on the way

- **WHEN** the pull into the light on Level 0 turns the screen white
- **THEN** "Level 1" shows in the white for a moment, then the white fades to show Level 1

#### Scenario: Paused during the pull

- **WHEN** the player releases the mouse while being pulled into the light
- **THEN** they arrive on the next level at the pause screen, and a click resumes there

### Requirement: One clock across the levels

The round's clock SHALL run on across levels, never shown during play. In single-player it SHALL
run only while the player is in the game, and not during the pull and the title. The won card
SHALL show the total time and, under it, each level's time, over the game, with the mouse still
captured; it SHALL stay until the player chooses Play again from the pause screen.

#### Scenario: Win screen times

- **WHEN** a player takes 3 minutes 12 seconds on Level 0, 4 minutes 5 seconds on Level 1 and 5
  minutes on Level 2
- **THEN** the won card says "You won." and "You escaped in 12:17." with each level's time under it

#### Scenario: Caught

- **WHEN** the creature catches the player
- **THEN** the lost card says "It caught you.", and the round starts again at Level 0

### Requirement: Every level has the same goal

On every level, one of the level's objects SHALL secretly be the key, and the crack of light SHALL
appear only once the player has it, as on Level 0.

#### Scenario: Searching Level 1

- **WHEN** a player looks closer at Level 1's objects
- **THEN** each one that is not the key gives a short line, and the key's object glitches, buzzes
  and is taken as on Level 0

### Requirement: Each level has its own look, sound and map

Each level SHALL be built with its own theme (walls, floor, ceiling, lights, objects and sound)
and its own map settings, and the look and sound SHALL change with the level. Level 0 SHALL look,
sound and play as before this change.

#### Scenario: Arriving on Level 1

- **WHEN** a player arrives on Level 1
- **THEN** they see the waiting rooms' painted walls, lino floor and Level 1's objects, and hear
  Level 1's hum, not Level 0's

#### Scenario: Back to Level 0

- **WHEN** a player plays again after reaching Level 1
- **THEN** Level 0 looks and sounds exactly as it did before

### Requirement: Level 1 is the waiting rooms

Level 1 SHALL be an endless public waiting area: painted walls with a darker band at waist
height, a speckled lino floor, a light ceiling, cooler light with some panels dead, its own hum
with now and then a far-off chime, and its own small objects. Rows of joined chairs SHALL stand
along room walls, some turned to face the wall.

#### Scenario: Looking around

- **WHEN** a player walks through Level 1's rooms
- **THEN** they find rows of chairs along walls, some facing the wall, and some ceiling panels
  that are dark

#### Scenario: Listening

- **WHEN** a player stays on Level 1 for a while
- **THEN** they hear a soft chime now and then, from no particular direction

### Requirement: Chairs are solid and never block the way

Chairs SHALL block the player as walls do. They SHALL stand only in rooms, along walls. Every
floor cell SHALL still be reachable, and openings SHALL stay at least as wide as without chairs.
No object SHALL be placed inside a row of chairs.

#### Scenario: Walking into chairs

- **WHEN** a player walks into a row of chairs
- **THEN** they stop at it, as at a wall

#### Scenario: Every map passable

- **WHEN** Level 1 maps are generated from many seeds, alone and multiplayer
- **THEN** every floor cell on each can be reached from the start

### Requirement: Which levels have the creature

Each level SHALL say whether the creature is on it. Level 0 and Level 2 SHALL have it and Level 1
SHALL NOT. On a level with the creature, it SHALL start afresh, away from the player, as on
Level 0. Choosing to play without the creature SHALL hold for the whole round.

#### Scenario: Arriving on Level 1 with the creature on Level 0

- **WHEN** a player plays with the creature and reaches Level 1
- **THEN** no creature is seen, heard or shown on the map on Level 1

#### Scenario: Arriving on Level 2

- **WHEN** a player plays with the creature and reaches Level 2
- **THEN** the creature roams Level 2 and can catch them, as on Level 0

#### Scenario: Without the creature

- **WHEN** a player chooses "Play without the creature"
- **THEN** there is no creature on any level of that round

### Requirement: A level is described in config

Each level SHALL be one entry in an ordered list in the game's config. An entry gives its name,
its changes to the default look and sound, its changes to the single-player and multiplayer map
settings, and whether the creature is on it. Adding an entry SHALL add a level after the others,
with no change to the round's code.

#### Scenario: Tuning Level 1

- **WHEN** a value in Level 1's entry changes, such as its paint colour
- **THEN** Level 1 shows the new value, and Level 0 is unchanged

### Requirement: Starting on a later level for testing

The dev menu SHALL let the admin choose which level a round starts on, from the next round.

#### Scenario: Start on Level 1

- **WHEN** the admin chooses to start on Level 1 and starts a new round
- **THEN** the round starts on Level 1

### Requirement: Level 2 is the archive

Level 2 SHALL be a basement records store. It has grey painted breeze-block walls, a bare
concrete floor, grey ceiling tiles, and cold light from narrow tube fittings, some of them dead.
Its sound is a low ventilation drone, and now and then a far-off metal clank from no particular
direction. Its objects are its own, each with its own line, and its goal is the same as every
level's: a disguised key among its objects, then the crack.

#### Scenario: Arriving on Level 2

- **WHEN** a player arrives on Level 2
- **THEN** they see blockwork walls, a concrete floor and tube lights, and hear the drone, not
  Level 1's hum or chime

#### Scenario: Listening

- **WHEN** a player stays on Level 2 for a while
- **THEN** they hear a far-off clank now and then

#### Scenario: Searching Level 2

- **WHEN** a player looks closer at Level 2's objects
- **THEN** each one that is not the key gives its own line, and the key's object glitches, buzzes
  and is taken as on the other levels

### Requirement: Shelving is solid and never blocks the way

On Level 2, rows of floor-to-ceiling shelving full of archive boxes SHALL stand inside rooms,
with aisles between them. Shelving SHALL block the player, the creature's sight and the light as
walls do, and SHALL be drawn like walls on the map. Shelving SHALL stand only inside a room,
never on the cells along a room's edge, so every floor cell stays reachable. The crack SHALL
never open on shelving.

#### Scenario: Walking the aisles

- **WHEN** a player walks into a stack room on Level 2
- **THEN** they find rows of shelving with aisles between them, and can walk round the room's
  edge to every aisle

#### Scenario: Every map passable

- **WHEN** Level 2 maps are generated from many seeds, alone and multiplayer
- **THEN** every floor cell on each can be reached from the start
- **AND** no shelving stands on a room's edge cells or outside a room

### Requirement: Rooms that repeat

A level's map settings SHALL be able to build its rooms from a few room shapes, each with a size
and a shelving layout, so that rooms of the same shape look the same inside. Level 2 SHALL use
this. Levels that do not SHALL generate exactly the same maps as before.

#### Scenario: Déjà vu

- **WHEN** a player explores Level 2
- **THEN** they find several rooms of the same size with the same shelving inside

#### Scenario: Earlier levels unchanged

- **WHEN** Level 0 or Level 1 is generated from a seed
- **THEN** its map is the same as before this change, for the same seed

### Requirement: Doors to nowhere

On Level 2, closed doors SHALL stand flat against plain walls here and there. No door SHALL ever
open. Looking closer at a door within reach SHALL give a short line saying it is locked. The crack
SHALL never open on a wall where a door stands. Doors SHALL NOT be shown on the map.

#### Scenario: Trying a door

- **WHEN** a player looks closer at a door on Level 2
- **THEN** they see "It's locked." and the door stays shut

#### Scenario: Door and crack

- **WHEN** the crack opens on Level 2
- **THEN** it is never on a wall where a door stands
