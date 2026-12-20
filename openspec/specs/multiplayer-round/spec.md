# multiplayer-round Specification

## Purpose

Describes how a round plays when several players share it: what they have in common, how they see
one another, and how finding the key, sharing it and escaping work for a group.

## Requirements

### Requirement: Everyone plays in the same world

All players in a multiplayer game SHALL be in the same map, with the same objects in the same
places, the same object being the key, and the same exit.

#### Scenario: Two players compare

- **WHEN** two players in one game stand in the same place and look the same way
- **THEN** they see the same walls, lights and objects

#### Scenario: Looking at a decoy

- **WHEN** one player looks closer at an ordinary object
- **THEN** only that player sees its message, and the object stays for everyone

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

### Requirement: Players see each other

Each other player SHALL be shown as a simple generated figure at their position, facing the way
they face, with their name readable above it, moving smoothly; seen from behind them, the name
SHALL read backwards. Each other player SHALL show as a dot on the map while they stand on a cell
the viewer has already seen. Each player keeps their own explored map.

#### Scenario: Friend walks past

- **WHEN** another player walks across a player's view
- **THEN** a figure with that player's name above it moves smoothly across

#### Scenario: Name from behind

- **WHEN** a player looks at another player from behind
- **THEN** the name above them reads backwards

#### Scenario: Friend on the map

- **WHEN** another player stands in an area the viewer has already explored
- **THEN** a dot for them shows on the viewer's map

#### Scenario: Friend in unexplored space

- **WHEN** another player stands where the viewer has never looked
- **THEN** no dot for them shows on the viewer's map

### Requirement: Players cannot pass through each other

Each player SHALL have a hitbox the size of their torso, from the floor to the shoulders, turning
with them, that other players cannot walk through. When one player walks into another, both SHALL
hear a short, low grunt. A player inside another's hitbox SHALL be able to walk out of it.

#### Scenario: Walking into a friend

- **WHEN** a player walks into another player
- **THEN** they are stopped at the other's body and have to go around
- **AND** both players hear a short grunt

#### Scenario: Starting on the same spot

- **WHEN** a player finds themselves inside another player's hitbox
- **THEN** they can walk out of it, and are stopped by it again once clear

### Requirement: A multiplayer round cannot be paused

Releasing the mouse (Esc), the touch pause button, or switching away SHALL only stop that
player's own control. The round and its clock SHALL carry on for everyone, and that player's
figure SHALL stay where it stood.

#### Scenario: One player presses Esc

- **WHEN** a player releases the mouse during a multiplayer round
- **THEN** the other players keep playing and see that player's figure standing still
- **AND** the round's clock keeps running

### Requirement: One clock for the round

The round's clock SHALL start when the host starts the round and run without stopping until the
round ends, across every level. It SHALL NOT be shown during play.

#### Scenario: Late joiner

- **WHEN** a player joins three minutes into a round and the round ends two minutes later
- **THEN** the end screen shows a time of five minutes to everyone

#### Scenario: Across levels

- **WHEN** a game takes four minutes on Level 0, including the move on, and three on Level 1
- **THEN** the end screen shows a time of seven minutes, with each level's time under it

### Requirement: Finding the key opens the exit for everyone

When any player looks closer at the key's object, that player SHALL receive a key, the object
SHALL vanish for everyone, and the crack of light SHALL appear for every player at the same place
(through walls and on the map, as in single-player), whether or not they hold a key.

#### Scenario: First player finds the key

- **WHEN** one player looks closer at the key's object
- **THEN** that player's key icon appears and they hear the pickup sound
- **AND** every player is told who found the key and can see the crack of light

#### Scenario: Two players click at once

- **WHEN** two players look closer at the key's object at nearly the same moment
- **THEN** exactly one of them receives the key

### Requirement: A key is copied by touch

When a player holding a key comes within touching distance (configurable) of a player without
one, the second player SHALL receive a key too, and the first SHALL keep theirs.

#### Scenario: Passing a copy

- **WHEN** a player with a key walks into a player without one
- **THEN** both players hold a key
- **AND** the receiving player's key icon appears, with a sound and a notice saying who gave it

#### Scenario: Not close enough

- **WHEN** a player with a key stands across a room from a player without one
- **THEN** the second player does not receive a key

### Requirement: Only key holders can leave

A player holding a key who walks into the crack of light SHALL be pulled into it and leave the
round. A player without a key who walks into it SHALL stay in the round and be told they need a
key.

#### Scenario: Holder escapes

- **WHEN** a player with a key walks into the crack
- **THEN** they are pulled into the light as in single-player and then wait on a screen that
  lists every player in the game, and for each one whether they are out or still inside and
  whether they hold a key
- **AND** their figure disappears for the players still inside, who are told they got out

#### Scenario: The waiting list keeps up

- **WHEN** a player still inside receives a key, escapes or leaves the game
- **THEN** the list on every waiting player's screen changes to match

#### Scenario: No key

- **WHEN** a player without a key walks into the crack
- **THEN** nothing happens except a short notice that they need a key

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

### Requirement: Leaving someone behind ends the round

If no player still inside holds a key and at least one player is still inside, because the last
key holder went through the crack, the round SHALL end at once for everyone. Players who got out
see who was abandoned and the score (those out, of all players); abandoned players see that they
were left behind.

#### Scenario: One left behind

- **WHEN** three of four players have escaped, John is still inside without a key, and the last
  key holder goes through the crack
- **THEN** the three see "You abandoned John. But at least you survived, yay." and a score of 3
  of 4
- **AND** John sees that the others left without him

### Requirement: A dropped connection does not strand players

If the last key holder inside leaves the game by disconnecting (not through the crack), a key
SHALL pass to one of the players still inside, so the round can still be finished. A player who
disconnects counts neither as escaped nor as abandoned. A player whose place is still held has
not left: this happens only once the hold time has ended without them coming back.

#### Scenario: Key holder's connection drops

- **WHEN** the only key holder inside loses their connection while two keyless players remain,
  and does not come back within the hold time
- **THEN** one of those two receives a key and is told so

#### Scenario: Key holder comes back in time

- **WHEN** the only key holder inside loses their connection and comes back within the hold time
- **THEN** they still hold their key, and nobody else is given one

### Requirement: Playing again together

After a round ends, the host SHALL be able to start a new round for everyone still in the game,
under the same invite code. A player the host accepts after a round has ended SHALL wait, and
enter the next round with everyone else.

#### Scenario: Host plays again

- **WHEN** the host chooses to play again on the end screen
- **THEN** every player still in the game enters a new round on a new map

#### Scenario: Joining after a round has ended

- **WHEN** the host accepts a player while the round's end screen is showing
- **THEN** that player is told they joined after the round ended and waits for the host
- **AND** they enter the next round with everyone else when the host plays again

### Requirement: A returning player is back where they were

A player who comes back within the hold time SHALL be in the same round: a guest where they last
stood, the host where the host last stood, facing the same way. They keep their key if they held
one, and stay out if they had got out. If the round ended while they were away, they SHALL see
how it ended.

#### Scenario: Guest with a key reloads

- **WHEN** a guest holding a key reloads the page in the middle of a round
- **THEN** they are back at the spot where they were, still holding the key, with the crack where it was

#### Scenario: Player who got out reloads

- **WHEN** a player who has got out reloads the page while others are still inside
- **THEN** they are back on the screen listing who is out and who is inside

#### Scenario: Round ended while away

- **WHEN** the round ends while a guest is away, and they come back within the hold time
- **THEN** they see the round's end screen, with the ending as the others saw it

### Requirement: The host's round survives a reload

The host's page SHALL keep its round so that a reload carries the same round on: the map, the
clock, the crack, who holds a key, who is out, how it ended if it has, and where the host stood.
The round's clock SHALL keep running in real time while the host is away.

#### Scenario: Host reloads mid-round

- **WHEN** the host reloads the page three minutes into a round, with the key found
- **THEN** the host is back on the same map, beside the crack's wall as before, holding their key
- **AND** a round won later shows the time counted from the round's real start

### Requirement: An away player is still in the round

While a player is away, their figure SHALL stay where it stood, shown as away: sunk into the floor
and flickering as if about to fade out. Keys SHALL NOT be copied to or from
them by touch. If the round ends meanwhile, they count as they stand: out if they got out,
abandoned if they were inside without a key when the last holder inside went through.

#### Scenario: A player drops out

- **WHEN** a player's connection drops during a round
- **THEN** the others see their figure sink into the floor where it stood and flicker
- **AND** when the player is back, the figure rises again and stops flickering

#### Scenario: Holder walks past an away player

- **WHEN** a key holder walks into the figure of a player who is away
- **THEN** no key is copied to the away player

#### Scenario: Abandoned while away

- **WHEN** the last key holder inside goes through the crack while a keyless player is away inside
- **THEN** the round ends with that player among those left behind
