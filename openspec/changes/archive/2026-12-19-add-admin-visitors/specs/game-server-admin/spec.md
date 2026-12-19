# Spec Delta

## ADDED Requirements

### Requirement: History recognises players by their browser

Each browser SHALL keep a random identifier of its own, and send it when it starts or joins a
game. The history SHALL keep it with the game for a host, and with each event for a guest. A
page that sends none SHALL still play, with its history kept without an identifier.

#### Scenario: A guest joins

- **WHEN** a guest is accepted into a game
- **THEN** the history keeps their browser's identifier with the event, alongside their name and
  address

#### Scenario: An older page joins

- **WHEN** a page from before this change joins a game, sending no identifier
- **THEN** it joins as usual, and the history keeps its events with no identifier

### Requirement: History is grouped by person

The admin page SHALL show the history one row per person who hosted or visited a game, with
their name, address, games hosted, games visited, rounds played and when they last played,
sortable by any of these. A person SHALL be recognised by their browser's identifier, or by name
and address where there is none, so a person who changes their name, or both hosts and visits,
stays one row. Opening a row SHALL list the games they hosted, with each game's players, comings
and goings, and results.

#### Scenario: One host, several games

- **WHEN** the same host has started three games in the last week
- **THEN** the admin page shows one row for them with a games hosted count of 3
- **AND** opening the row lists the three games with their players and results

#### Scenario: Someone who hosts and visits

- **WHEN** a person has hosted one game and, from the same browser, joined another host's game
- **THEN** the admin page shows one row for them, with 1 game hosted and 1 visited

#### Scenario: Sort by games visited

- **WHEN** the admin sorts the people by games visited
- **THEN** the person who visited the most games is first

#### Scenario: Two people with the same name

- **WHEN** two different people, each calling themselves "Sam", play from their own browsers
- **THEN** the admin page shows two rows, told apart by their addresses

### Requirement: History shows who played with whom

Opening a person's row SHALL list who they played with: the hosts whose games they visited and
the guests who visited their games, each with the number of games together, most first.

#### Scenario: A guest who visits two hosts

- **WHEN** a guest has joined two games of one host and one game of another
- **THEN** their row shows a games visited count of 3
- **AND** opening it shows that they played 2 games with the first host and 1 with the other

#### Scenario: A host's guests

- **WHEN** opening the row of the first host
- **THEN** it shows that the guest played 2 games with them

## REMOVED Requirements

### Requirement: History is grouped by host

**Reason**: The history is now grouped by person, guests as well as hosts.
**Migration**: Replaced by "History is grouped by person" and "History shows who played with
whom".
