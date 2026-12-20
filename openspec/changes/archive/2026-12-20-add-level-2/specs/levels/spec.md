## MODIFIED Requirements

### Requirement: A round goes through the levels in order

A round SHALL start at Level 0. Escaping a level that is not the last SHALL take the player on to
the next level, on a freshly generated map, instead of ending the round. Escaping the last level
SHALL win the round. Level 2 SHALL be the last level.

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
- **THEN** they are pulled into the light and the win screen shows

#### Scenario: Playing again

- **WHEN** the player chooses Play again on an end screen
- **THEN** the new round starts at Level 0

### Requirement: One clock across the levels

The round's clock SHALL run on across levels, never shown during play. In single-player it SHALL
run only while the player is in the game, and not during the pull and the title. The win screen
SHALL show the total time and, under it, each level's time.

#### Scenario: Win screen times

- **WHEN** a player takes 3 minutes 12 seconds on Level 0, 4 minutes 5 seconds on Level 1 and 5
  minutes on Level 2
- **THEN** the win screen says "Well done, you escaped in 12:17." with each level's time under it

#### Scenario: Caught

- **WHEN** the creature catches the player
- **THEN** the end screen says "It caught you." and the round is over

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

## ADDED Requirements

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
