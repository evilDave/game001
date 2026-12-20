# Spec Delta

## MODIFIED Requirements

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
