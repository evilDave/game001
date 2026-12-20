# Spec Delta

## MODIFIED Requirements

### Requirement: Game history

The server SHALL keep a history of every game started: when, the host's name and address, how
long it lasted, the most players it had, each player who was accepted, refused, left or was
removed, and how each round ended (won, abandoned, caught by the creature or not finished, with
its time, score and the names left behind or caught). The host's browser SHALL tell the server
when each round starts, so that a round still going is recorded as not finished.

#### Scenario: A finished game

- **WHEN** a host starts a game, two guests join, one leaves, and the round ends with everyone
  out
- **THEN** the game's history shows its start time and length, the three players, the times the
  guests joined and the one left, and that the round was won, with its time

#### Scenario: A game with several rounds

- **WHEN** a host plays two rounds in one game, the first won and the second ending with a player
  abandoned
- **THEN** the game's history lists both rounds with their own results

#### Scenario: Won with someone caught

- **WHEN** a round is won with Sam caught on the last level
- **THEN** the game's history shows the round as won, with its time, and that the creature caught
  Sam

#### Scenario: Lost to the creature

- **WHEN** the creature catches everyone in a round
- **THEN** the game's history shows the round as caught by the creature, with its time

#### Scenario: A round cut short

- **WHEN** the host leaves, is removed, or the admin stops the game while a round is being played
- **THEN** the game's history lists that round as not finished
