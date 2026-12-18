# multiplayer-session Specification

## Purpose

Lets several people get into the same game: one player starts it and hands out an invite, others
ask to join by name, and the host decides who comes in.

## Requirements

### Requirement: Single-player needs no server

The existing single-player game SHALL keep working unchanged, and SHALL be playable when the game
server cannot be reached.

#### Scenario: Server is down

- **WHEN** a player opens the game while the server cannot be reached
- **THEN** the single-player buttons work as before
- **AND** starting or joining a multiplayer game shows a plain message that multiplayer is not
  available right now

### Requirement: Every multiplayer player has a name

A player MUST give a name before starting or joining a multiplayer game. A name SHALL be 1 to 16
characters after trimming spaces (the limit is configurable), SHALL be shown as plain text only,
and SHALL be remembered in the browser for next time. No two players in one game may have the
same name, ignoring case.

#### Scenario: No name given

- **WHEN** a player tries to start or join a multiplayer game with an empty name
- **THEN** the game does not continue and asks for a name

#### Scenario: Name already in the game

- **WHEN** a player asks to join a game that already has a player called "Sam" using the name
  "sam"
- **THEN** they are asked to choose a different name
- **AND** the host is not asked about them

#### Scenario: Name remembered

- **WHEN** a player who gave the name "Sam" before opens the game again in the same browser
- **THEN** the name field already holds "Sam"

### Requirement: Starting a multiplayer game

A player SHALL be able to start a multiplayer game from the start screen. That player becomes the
host, enters the round at once, and can play alone until others join.

#### Scenario: Host starts a game

- **WHEN** a named player chooses to start a multiplayer game
- **THEN** a new game is created with them as host and its own invite code
- **AND** they enter a new multiplayer round

#### Scenario: New games are switched off

- **WHEN** a player chooses to start a multiplayer game while the admin has stopped new games
- **THEN** no game is created and the player is told new games are not being started right now

### Requirement: Invite code and link

Each multiplayer game SHALL have an invite code of five words drawn at random from the EFF short
word list, unique among running games. The host SHALL be able to see the code and copy an invite
link that carries it, at any time during the game without leaving it for good. A typed code SHALL
be accepted in any letter case, with spaces or hyphens between the words.

#### Scenario: Host shares the link

- **WHEN** the host releases the mouse during play
- **THEN** the pause screen shows the invite code and a button that copies the invite link

#### Scenario: Friend opens the link

- **WHEN** someone opens the invite link
- **THEN** the game opens on the join screen with the code already filled in

#### Scenario: Code typed loosely

- **WHEN** a player types the right five words in capitals, separated by spaces
- **THEN** the code is accepted

### Requirement: Joining needs the host's approval

A player who enters a valid code and a name SHALL wait until the host accepts or refuses them.
Nobody enters a game without the host accepting them.

#### Scenario: Host accepts

- **WHEN** a player asks to join and the host answers yes
- **THEN** the player enters the round

#### Scenario: Host refuses

- **WHEN** a player asks to join and the host answers no
- **THEN** the player is told the host did not let them in and stays out of the game

#### Scenario: Wrong code

- **WHEN** a player enters a code that matches no running game
- **THEN** they are told no game was found, with no hint about which codes exist

#### Scenario: Waiting player gives up

- **WHEN** a player waiting for an answer closes the page or cancels
- **THEN** their request disappears from the host's screen

### Requirement: The host answers without leaving play

A join request SHALL appear to the host as a notice over the game naming the player, answerable
with one key press for yes and one for no (or two buttons on a touch screen), while the host
keeps moving and looking. Several requests SHALL queue and be shown one at a time.

#### Scenario: Request arrives during play

- **WHEN** "Sam" asks to join while the host is walking with the mouse captured
- **THEN** a notice "Sam wants to join" appears with the yes and no keys
- **AND** the host can keep walking and looking, and the mouse stays captured

#### Scenario: Two requests at once

- **WHEN** two players ask to join at nearly the same time
- **THEN** the host is asked about the first, then about the second

### Requirement: Player limit

A multiplayer game SHALL hold at most 8 players, the host included (configurable).

#### Scenario: Game is full

- **WHEN** a player asks to join a game that already has 8 players
- **THEN** they are told the game is full and the host is not asked

### Requirement: Guests leaving

A guest who closes the page or loses their connection SHALL leave the game: their figure
disappears for everyone, and the others are told. They may ask to join again with the same code,
and the host is asked again.

#### Scenario: Guest loses connection

- **WHEN** a guest's connection drops
- **THEN** the other players see a short notice that the guest left and no longer see their figure

#### Scenario: Guest comes back

- **WHEN** a guest who left asks to join again with the same code
- **THEN** the host is asked to accept them as for a new player

### Requirement: The game ends when the host leaves

When the host closes the page or loses their connection, the game SHALL end for every player, and
its code SHALL stop working.

#### Scenario: Host closes the page

- **WHEN** the host closes the page during a round
- **THEN** every guest sees a screen saying the host left and the game is over
- **AND** a player entering that game's code is told no game was found

### Requirement: Limits on guessing and flooding

The server SHALL limit how often one network address may try codes and start games, and SHALL
refuse messages that are too large or malformed (limits configurable).

#### Scenario: Many wrong codes

- **WHEN** one address tries more wrong codes than the limit allows within the set time
- **THEN** further tries from that address are refused for a while, even with a right code
