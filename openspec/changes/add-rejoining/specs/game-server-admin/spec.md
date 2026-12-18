# Spec Delta

## MODIFIED Requirements

### Requirement: See running games

The admin page SHALL list every running game with its invite code, when it started, and each
player's name, network address, role (host or guest) and time of joining. It SHALL also show
players waiting for a host's answer. A player who is away SHALL be marked as away, with how long
their place is still held. A game whose host is away is still running.

#### Scenario: Two games running

- **WHEN** the admin opens the page while two games are running
- **THEN** both games are listed with their players' names and addresses

#### Scenario: List refreshes

- **WHEN** a player joins a game while the admin page is open
- **THEN** the player appears in the list within a few seconds, or when the admin refreshes

#### Scenario: Player away

- **WHEN** a guest reloads the page while the admin page is open
- **THEN** the guest is marked as away until they are back, then shown as before

### Requirement: Remove a player

The admin SHALL be able to remove one player from a game. A removed guest leaves as if they had
disconnected, and is told they were removed. Removing the host ends the game. Removing a player who
is away SHALL end their held place at once, so they cannot come back without asking again.

#### Scenario: Admin removes a guest

- **WHEN** the admin removes a guest
- **THEN** that guest sees that they were removed from the game
- **AND** the others carry on and see that the guest left

#### Scenario: Admin removes an away guest

- **WHEN** the admin removes a guest who is away, and the guest's page then comes back
- **THEN** the guest is told their place in the game has gone
