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

A player SHALL be able to start a multiplayer game from the start screen, with the creature or
without it. That player becomes the host, enters the round at once, and can play alone until
others join. Everyone who joins plays the round as the host chose.

#### Scenario: Host starts a game

- **WHEN** a named player chooses to start a multiplayer game
- **THEN** a new game is created with them as host and its own invite code
- **AND** they enter a new multiplayer round, with the creature

#### Scenario: Host starts a game without the creature

- **WHEN** a named player chooses to start a multiplayer game without the creature
- **THEN** they enter a new multiplayer round with no creature on any level
- **AND** a guest who joins that round finds no creature either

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

A guest who closes the page or loses their connection SHALL first be away, with their place held
(see "A player who drops out keeps their place"). If they are not back when the hold time ends,
they SHALL leave the game: their figure disappears for everyone, and the others are told. A guest
who leaves on purpose SHALL leave at once. Once gone, they may ask to join again with the same
code, and the host is asked again.

#### Scenario: Guest loses connection

- **WHEN** a guest's connection drops and they do not come back within the hold time
- **THEN** the other players see a short notice that the guest left and no longer see their figure

#### Scenario: Guest comes back

- **WHEN** a guest who has left asks to join again with the same code
- **THEN** the host is asked to accept them as for a new player

### Requirement: The game ends when the host leaves

When the host closes the page or loses their connection, the host SHALL first be away, with the
game held (see "A player who drops out keeps their place"). If the host is not back when the hold
time ends, or leaves on purpose, the game SHALL end for every player, and its code SHALL stop
working.

#### Scenario: Host closes the page

- **WHEN** the host closes the page during a round and does not come back within the hold time
- **THEN** every guest sees a screen saying the host left and the game is over
- **AND** a player entering that game's code is told no game was found

### Requirement: Limits on guessing and flooding

The server SHALL limit how often one network address may try codes and start games, and SHALL
refuse messages that are too large or malformed (limits configurable).

#### Scenario: Many wrong codes

- **WHEN** one address tries more wrong codes than the limit allows within the set time
- **THEN** further tries from that address are refused for a while, even with a right code

### Requirement: A player who drops out keeps their place

When a player's connection ends without them leaving on purpose (a reload, a lost connection, a
suspended page), their place in the game SHALL be held for a set time, the same for host and
guests (5 minutes to start with). Meanwhile they count as in the game, the others are told they
lost connection, and their name cannot be taken.

#### Scenario: Guest's connection drops

- **WHEN** a guest's connection drops during a round
- **THEN** the other players see a notice that the guest lost connection
- **AND** the guest's figure stays where it stood, sunk into the floor and flickering

#### Scenario: Name of an away player

- **WHEN** someone asks to join with the name of a player who is away
- **THEN** they are refused because the name is taken

#### Scenario: Game is full with an away player

- **WHEN** a game has the most players allowed, one of them away, and someone asks to join
- **THEN** they are refused because the game is full

### Requirement: Coming back after a reload

The browser SHALL remember its player's place in a game. A page of that browser opened while the
place is held (a reload, a new tab, or the browser closed and opened again) SHALL go straight
back into the game, without the start screen and without asking the host, host and guest alike.
Another browser or device SHALL NOT take the place. If a second tab of the browser takes the
place while the first is still in the game, the first SHALL be told the game was opened in
another tab.

#### Scenario: Guest reloads

- **WHEN** a guest reloads the page during a round
- **THEN** they are back in the same game within a few seconds, without the host being asked
- **AND** the other players see a notice that the guest is back

#### Scenario: Browser closed and opened again

- **WHEN** a guest closes the browser during a round and opens the game again within the hold time
- **THEN** they are back in the same game, without the host being asked

#### Scenario: Host's browser closed and opened again

- **WHEN** the host closes the browser during a round and opens the game again within the hold
  time
- **THEN** the host is back in the same game, with the same invite code and the same guests

#### Scenario: Another tab of the same browser

- **WHEN** a player in a game opens the game in a second tab of the same browser
- **THEN** the second tab goes into the game
- **AND** the first tab shows that the game was opened in another tab

#### Scenario: Another browser

- **WHEN** someone opens the game in a different browser
- **THEN** it shows the start screen, not the game

### Requirement: Reconnecting by itself

A connection that has died without closing (no answer to the game's regular heartbeat) SHALL
count as dropped, and so SHALL the browser saying it has gone offline. When a player's
connection drops while their page stays open, the game SHALL try to reconnect by
itself until the hold time ends, showing "Reconnecting…" and holding the player still. If it
cannot, the player SHALL see the screen saying the connection was lost.

#### Scenario: Network blip

- **WHEN** a guest's network drops for ten seconds
- **THEN** the guest sees "Reconnecting…", and is back in the game once the network returns

#### Scenario: Network gone

- **WHEN** a player's network stays down past the hold time
- **THEN** they see the screen saying the connection was lost, and OK goes back to the start screen

### Requirement: Coming back too late

A player who comes back after their place has gone SHALL be told so. A guest SHALL then see the
join screen with the game's code filled in, to ask the host again.

#### Scenario: Guest reloads too late

- **WHEN** a guest's page comes back after the hold time has ended, the game still running
- **THEN** they are told their place in the game has gone
- **AND** the join screen shows with the code filled in

#### Scenario: Host comes back too late

- **WHEN** the host's page comes back after the hold time has ended
- **THEN** they are told the game is over

### Requirement: Guests wait for an away host

While the host is away, guests SHALL keep playing. A guest who does something the host must
decide (looks closer at the key's object, walks into the crack, or bumps into someone) SHALL be
held on a "Waiting for the host…" screen until the host is back or the game ends. The screen SHALL
offer to leave the game.

#### Scenario: Host reloads

- **WHEN** the host's connection drops
- **THEN** every guest sees a notice that the host lost connection, and keeps walking

#### Scenario: Guest needs the host

- **WHEN** a guest walks into the crack with a key while the host is away
- **THEN** the guest is held on "Waiting for the host…", and is not pulled into the light

#### Scenario: Guest gives up waiting

- **WHEN** a guest waiting for the host chooses to leave the game
- **THEN** they leave the game at once and see the start screen

### Requirement: The host's round wins

When the host comes back, every guest's round SHALL be brought into line with the host's: the
map, the time, the crack, who holds a key, who is out, and how the round ended if it has. Each
guest SHALL stay where they stand.

#### Scenario: Host is back

- **WHEN** the host comes back after a reload while a guest waits for them
- **THEN** the guest is let go and plays on, with the keys and the crack as the host has them

### Requirement: Leaving on purpose

A player in a multiplayer game SHALL be able to leave it on purpose, from the pause screen and
from the waiting and reconnecting screens. Leaving on purpose SHALL hold no place. A host who
leaves on purpose ends the game.

#### Scenario: Guest leaves

- **WHEN** a guest chooses "Leave game"
- **THEN** they see the start screen
- **AND** the others see at once that the guest left

### Requirement: The host sees who is playing

The host's pause screen SHALL list every player in the game, the host first, each with whether
they are connected or away (with how long their place is still held), and whether they are
inside without a key, inside with a key, or out. It SHALL also list the players asking to join,
with Yes and No. The list SHALL stay current while the pause screen is open. Guests SHALL NOT see
it.

#### Scenario: Host opens the pause screen

- **WHEN** the host presses Esc during a round with two guests, one of them away
- **THEN** the pause screen lists the host and both guests, the away guest marked "away" with the
  time left

#### Scenario: Someone asks to join

- **WHEN** a player asks to join while the host's pause screen is open
- **THEN** they appear in the list with Yes and No, and answering there lets them in or not

### Requirement: The host can kick, ban and move guests

From the list, the host SHALL be able to kick a guest, ban a guest from the game, bring a guest
beside the host, and go to a guest. Kicking and banning SHALL take a second click, and SHALL work
for a guest who is away. A kicked guest leaves at once and may ask to join again. A banned guest
leaves at once, and SHALL be refused by that game from then on without the host being asked.
Moving SHALL be offered only for a guest who is connected and inside.

#### Scenario: Host kicks an away guest

- **WHEN** the host kicks a guest who is away
- **THEN** the others see the guest leave
- **AND** if the guest's browser comes back, they are told their place in the game has gone

#### Scenario: Host bans a guest

- **WHEN** the host bans a guest, and that guest asks to join the same game again
- **THEN** they are refused without the host being asked, told the host has not let them back

#### Scenario: Bring a guest to the host

- **WHEN** the host chooses "Bring to me" for a guest
- **THEN** the guest is moved to open floor beside the host, and told the host brought them

#### Scenario: Host goes to a guest

- **WHEN** the host chooses "Go to them" for a guest
- **THEN** the host is moved beside the guest
