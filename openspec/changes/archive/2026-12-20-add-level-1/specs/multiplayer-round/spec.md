# Spec Delta

## MODIFIED Requirements

### Requirement: The multiplayer map

Each level of a multiplayer round SHALL be played on a freshly generated map of about half the
open floor of the standard single-player map, with at most 20 rooms (all configurable, per
level). There SHALL be no creature in a multiplayer round.

#### Scenario: Multiplayer round starts

- **WHEN** a host starts a multiplayer game
- **THEN** the map has no more than 20 rooms and no creature is seen, heard or shown on the map

#### Scenario: Multiplayer Level 1

- **WHEN** a multiplayer game moves on to Level 1
- **THEN** Level 1's map has no more than 20 rooms

### Requirement: Joining players appear next to the host

A player accepted into a round already under way SHALL appear on open floor beside the host's
current position, or beside where the host last stood if the host has already escaped, on the
level the game is on.

#### Scenario: Join mid-round

- **WHEN** the host accepts a player while standing in a corridor
- **THEN** the new player starts within a couple of metres of the host, not inside a wall

- **AND** the round's clock keeps running

#### Scenario: Join on Level 1

- **WHEN** the host accepts a player while the game is on Level 1
- **THEN** the new player starts on Level 1, beside the host

### Requirement: One clock for the round

The round's clock SHALL start when the host starts the round and run without stopping until the
round ends, across every level. It SHALL NOT be shown during play.

#### Scenario: Late joiner

- **WHEN** a player joins three minutes into a round and the round ends two minutes later
- **THEN** the end screen shows a time of five minutes to everyone

#### Scenario: Across levels

- **WHEN** a game takes four minutes on Level 0, including the move on, and three on Level 1
- **THEN** the end screen shows a time of seven minutes, with each level's time under it

### Requirement: The round is won when everyone is out

When every player in the game has left through the crack of the last level, the round SHALL end
for all with a screen saying everyone escaped, the time taken and each level's time. When every
player has left through the crack of an earlier level, the whole game SHALL move on to the next
level together: on a fresh map that everyone shares, each player beside the host at its start,
after the next level's name shows in the white.

#### Scenario: All four get out

- **WHEN** the last of four players goes through the crack on the last level
- **THEN** every player sees that everyone escaped, with the round's time and each level's time

#### Scenario: All out of Level 0

- **WHEN** the last of three players goes through the crack on Level 0
- **THEN** all three see "Level 1" in the white, then stand together on Level 1 with no key
- **AND** players who were waiting on the screen of who is out click once to enter

#### Scenario: Waiting for the others on Level 0

- **WHEN** two of three players have gone through the crack on Level 0
- **THEN** those two wait on the screen listing who is out, and nobody moves on yet
