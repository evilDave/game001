# Spec Delta

## MODIFIED Requirements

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

## ADDED Requirements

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
