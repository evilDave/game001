## MODIFIED Requirements

### Requirement: A round goes through the levels in order

A round SHALL start at Level 0. Escaping a level that is not the last SHALL take the player on to
the next level, on a freshly generated map, instead of ending the round. Escaping the last level
SHALL win the round. Losing the round SHALL start it again at Level 0.

#### Scenario: Escaping Level 0

- **WHEN** a player holding the key walks into the crack of light on Level 0
- **THEN** they are pulled into the light as before
- **AND** they arrive at the start of Level 1, with no key, and the round goes on

#### Scenario: Escaping the last level

- **WHEN** a player holding the key walks into the crack of light on Level 1
- **THEN** they are pulled into the light and the won card shows

#### Scenario: Playing again

- **WHEN** the player presses Esc on the won card and chooses Play again
- **THEN** the new round starts at Level 0

#### Scenario: Caught alone

- **WHEN** the creature catches a player playing alone
- **THEN** a card says "You lost." and "It caught you."
- **AND** then "Level 0" shows in the white, and a new round starts on Level 0 with the clock
  from 0, with no click

### Requirement: One clock across the levels

The round's clock SHALL run on across levels, never shown during play. In single-player it SHALL
run only while the player is in the game, and not during the pull and the title. The won card
SHALL show the total time and, under it, each level's time, over the game, with the mouse still
captured; it SHALL stay until the player chooses Play again from the pause screen.

#### Scenario: Win screen times

- **WHEN** a player takes 3 minutes 12 seconds on Level 0 and 4 minutes 5 seconds on Level 1
- **THEN** the won card says "You won." and "You escaped in 7:17." with each level's time under it

#### Scenario: Caught

- **WHEN** the creature catches the player
- **THEN** the lost card says "It caught you.", and the round starts again at Level 0
