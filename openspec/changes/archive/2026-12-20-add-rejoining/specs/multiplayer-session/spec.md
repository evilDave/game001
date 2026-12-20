# Spec Delta

## MODIFIED Requirements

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

## ADDED Requirements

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
