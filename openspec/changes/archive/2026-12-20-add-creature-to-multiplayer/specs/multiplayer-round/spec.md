# Spec Delta

## MODIFIED Requirements

### Requirement: The multiplayer map

Each level of a multiplayer round SHALL be played on a freshly generated map of about half the
open floor of the standard single-player map, with at most 20 rooms (all configurable, per
level).

#### Scenario: Multiplayer round starts

- **WHEN** a host starts a multiplayer game
- **THEN** the map has no more than 20 rooms

#### Scenario: Multiplayer Level 1

- **WHEN** a multiplayer game moves on to Level 1
- **THEN** Level 1's map has no more than 20 rooms

### Requirement: The round is won when everyone is out

A level SHALL end only when everyone has got out, when someone got out and nobody left inside
holds a key, or when the creature catches the last player inside. It SHALL be won if anyone got
out of it. A won level that is not the last SHALL show everyone a won card, then its next level's
name in the white, and the whole game SHALL move on together, those caught or left behind
included, each beside the host at the next level's start. The last level won SHALL win the round.

#### Scenario: All four get out

- **WHEN** the last of four players goes through the crack on the last level
- **THEN** every player sees "You won." with that everyone got out, the round's time and each
  level's time

#### Scenario: All out of Level 0

- **WHEN** the last of three players goes through the crack on Level 0
- **THEN** all three see "You won." with that everyone got out, then "Level 1" in the white
- **AND** then all three stand together on Level 1 with no key, playing on without a click

#### Scenario: Caught on Level 0, on to Level 1

- **WHEN** Sam is caught on Level 0 and the other two players go through its crack
- **THEN** all three see the level won, then all three, Sam included, stand together on Level 1

#### Scenario: Waiting for the others on Level 0

- **WHEN** two of three players have gone through the crack on Level 0, and the third holds a key
- **THEN** those two wait on the card listing who is out, and nobody moves on yet

#### Scenario: The host waits for a guest with a key

- **WHEN** the host goes through the crack on Level 0 while a guest still inside holds a key
- **THEN** the host waits on the card listing who is out, and nothing moves on yet

### Requirement: Leaving someone behind ends the round

If the last key holder inside goes through the crack, leaving players inside without a key, the
level SHALL end at once for everyone, as won. Each player SHALL see how it went for them, with the
score (those out, of all players). A caught player SHALL NOT count as left behind. On a level
that is not the last, those left behind SHALL move on with everyone.

#### Scenario: One left behind

- **WHEN** three of four players have escaped, John is still inside without a key, and the last
  key holder goes through the crack on the last level
- **THEN** the three see "You won." with that they left John behind and a score of 3 of 4
- **AND** John sees "You won." with that the others left without him but got out

#### Scenario: Left behind on Level 0

- **WHEN** John is still inside Level 0 without a key and the last key holder goes through
- **THEN** everyone sees the level won, then John moves on to Level 1 with the others

#### Scenario: One left behind, one caught

- **WHEN** Sam has been caught, John is still inside without a key, and the last key holder of
  the other two goes through the crack on the last level
- **THEN** the two out see that it caught Sam and that they left John behind, with a score of 2
  of 4
- **AND** Sam sees that it caught them, but the others got out

### Requirement: Playing again together

After a round is won, the host SHALL be able to start a new round for everyone still in the game,
under the same invite code, with the creature or without it, from the pause screen. Guests SHALL
see that they are waiting for the host. A player the host accepts after a round has ended SHALL
wait, and enter the next round with everyone else.

#### Scenario: Host plays again

- **WHEN** the host presses Esc on the won card and chooses Play again
- **THEN** every player still in the game enters a new round on a new map, with the creature

#### Scenario: Host plays again without the creature

- **WHEN** the host chooses to play again without the creature
- **THEN** every player still in the game enters a new round with no creature on any level

#### Scenario: Joining after a round has ended

- **WHEN** the host accepts a player while the round's won card is showing
- **THEN** that player is told they joined after the round ended and waits for the host
- **AND** they enter the next round with everyone else when the host plays again

### Requirement: A returning player is back where they were

A player who comes back within the hold time SHALL be in the same round: a guest where they last
stood, the host where the host last stood, facing the same way. They keep their key if they held
one, and stay out if they had got out or been caught. If the round ended while they were away,
they SHALL see how it ended.

#### Scenario: Guest with a key reloads

- **WHEN** a guest holding a key reloads the page in the middle of a round
- **THEN** they are back at the spot where they were, still holding the key, with the crack where it was

#### Scenario: Player who got out reloads

- **WHEN** a player who has got out reloads the page while others are still inside
- **THEN** they are back on the screen listing who is out and who is inside

#### Scenario: Caught player reloads

- **WHEN** a player the creature caught reloads the page while others are still inside
- **THEN** they are back on the screen listing who is out, caught and inside

#### Scenario: Round ended while away

- **WHEN** the round ends while a guest is away, and they come back within the hold time
- **THEN** they see the round's end screen, with the ending as the others saw it

### Requirement: The host's round survives a reload

The host's page SHALL keep its round so that a reload carries the same round on: the map, the
clock, the crack, who holds a key, who is out, who was caught, whether the round has the creature
and where it stood, how it ended if it has, and where the host stood. The round's clock SHALL keep
running in real time while the host is away.

#### Scenario: Host reloads mid-round

- **WHEN** the host reloads the page three minutes into a round, with the key found
- **THEN** the host is back on the same map, beside the crack's wall as before, holding their key
- **AND** a round won later shows the time counted from the round's real start

#### Scenario: Host reloads with the creature about

- **WHEN** the host reloads the page while the creature roams Level 0
- **THEN** the creature is back where it stood, for everyone, and roams on

## ADDED Requirements

### Requirement: The creature in a multiplayer round

A multiplayer round SHALL have the creature if the host chose it, on every level whose config has
it, and SHALL NOT have it on any level otherwise. There SHALL be one creature for everyone in the
game: every player sees and hears it in the same place, doing the same thing. Each player SHALL see
it on their own map only while it stands on a cell that player has seen. It SHALL start afresh on
each level that has it, away from the players' start.

#### Scenario: Two players see the same creature

- **WHEN** two players in one game look at the creature from different places
- **THEN** both see it in the same place, walking the same way

#### Scenario: On the map

- **WHEN** the creature stands on a cell one player has seen and the other has not
- **THEN** its dot shows on the first player's map and not on the second's

#### Scenario: Level 1

- **WHEN** a game with the creature moves on to Level 1
- **THEN** no creature is seen, heard or shown on the map on Level 1

#### Scenario: Without the creature

- **WHEN** the host starts a round without the creature
- **THEN** no player sees, hears or is caught by a creature on any level of that round

### Requirement: The creature hunts the nearest player it can see

The creature SHALL chase the nearest player it can see, by the same rules of sight and speed as
alone. Once it can see nobody, it SHALL follow the trail of the last player it chased, for the
same time as alone, then roam. It SHALL see and catch a player who has released the mouse or
switched away, as nobody can pause. It SHALL ignore a player who is away (their place held), out
or caught.

#### Scenario: Two in sight

- **WHEN** the creature can see two players, one 8 m away and one 15 m away
- **THEN** it chases the one 8 m away

#### Scenario: Losing sight

- **WHEN** the player it chases goes round a corner and no other player is in sight
- **THEN** it follows that player's trail

#### Scenario: Paused player

- **WHEN** a player releases the mouse and their figure stands in the creature's sight
- **THEN** the creature chases them, and can catch them

#### Scenario: Away player

- **WHEN** a player's connection drops and their figure stands in the creature's sight
- **THEN** the creature does not chase them

### Requirement: Everyone hears the creature

Every player within the creature's hearing range SHALL hear it groan when it spots any player, and
tap while it hunts any player, louder the closer it is to them, as alone.

#### Scenario: Hearing a friend hunted

- **WHEN** the creature hunts one player 10 m from another
- **THEN** the other player hears its tapping too

#### Scenario: Hearing a friend spotted

- **WHEN** the creature spots one player 15 m from another
- **THEN** both hear it groan

### Requirement: A caught player is out for the level

When the creature comes within catching distance of a player inside, as that player sees it, that
player SHALL be caught: they hear the caught sound, then wait on the card listing who is out,
caught and inside, until the level ends. The others SHALL be told who was caught and no longer see
them. A caught player comes back in with everyone on the next level. Nobody SHALL be caught while
the host is away.

#### Scenario: Sam is caught

- **WHEN** the creature reaches Sam during a round with three players
- **THEN** Sam hears the caught sound and waits on the card of who is out
- **AND** the other two are told it caught Sam, and no longer see Sam's figure

#### Scenario: Host away

- **WHEN** the host's connection has dropped and a guest walks up to the creature
- **THEN** the guest is not caught

### Requirement: A caught key holder's key passes on

If the creature catches the last key holder inside while others are still inside and nobody has
got out of the level, a key SHALL pass to one of them, who is told why. If someone has got out,
the level SHALL end there, won.

#### Scenario: Caught with the only key

- **WHEN** the creature catches the only key holder inside while two keyless players remain, and
  nobody has got out
- **THEN** one of those two receives a key and is told it caught the holder

#### Scenario: Caught with the last key after someone got out

- **WHEN** Ana has got out of Level 0, and the creature catches Sam, the last key holder inside,
  while John is still inside without a key
- **THEN** the level ends, won, and all three move on to Level 1

### Requirement: Escaping with someone caught

When a round is won with some players caught on the last level, those out SHALL see that they got
out, who was caught, and the score (those out, of everyone in the game). Those caught SHALL see
that it caught them but the others got out. Catches on earlier levels SHALL NOT show.

#### Scenario: Two out, one caught, on the last level

- **WHEN** Sam is caught on the last level and the other two players go through its crack
- **THEN** the two see "You won." with that they got out and it caught Sam, and a score of 2 of 3
- **AND** Sam sees "You won." with that it caught them, but the others got out

### Requirement: Everyone caught loses the round

If nobody is left inside a level and nobody got out of it, because the creature caught every
player still inside, the round SHALL be lost for everyone: a lost card with the round's time,
then the first level's name in the white, then a new round on the first level for everyone still
in the game, the clock from 0, with the creature as before. The host's new round SHALL be recorded
in the history as a new round.

#### Scenario: Both caught

- **WHEN** the creature catches both players of a game, one after the other, on Level 0
- **THEN** both see "You lost." and "It caught everyone."
- **AND** then "Level 0" in the white, and both stand together at the start of a new Level 0

### Requirement: The cards when a level ends

The cards that show when a level ends, the waiting card for those out, the won and lost cards and
the next level's name, SHALL show over the game, which stays in view, alone and together. The
mouse SHALL stay captured and the player held where they stand, with no pause screen and no
buttons. Esc SHALL open the pause screen over the card.

#### Scenario: Waiting while still in the game

- **WHEN** a player goes through the crack while others are still inside
- **THEN** the card listing who is out shows over the level, and the mouse stays captured

#### Scenario: Pausing on a card

- **WHEN** a player presses Esc while the won card shows
- **THEN** the pause screen opens over it, and a click goes back to the card

### Requirement: Seeing who holds a key

Each other player's figure SHALL hold a key in its right hand while that player holds a key. When
a key is copied by touch, both the player given it and the player giving it SHALL hear the key
sound.

#### Scenario: Copying a key

- **WHEN** Ana, holding a key, touches Sam, who has none
- **THEN** both hear the key sound
- **AND** everyone else now sees a key in Sam's right hand as well as Ana's
