## MODIFIED Requirements

### Requirement: One clock for the round

The round's clock SHALL start when the host starts the round and run without stopping until the
round ends, across every level. It SHALL NOT be shown during play.

#### Scenario: Late joiner

- **WHEN** a player joins three minutes into a round and the round ends two minutes later
- **THEN** the end screen shows a time of five minutes to everyone

#### Scenario: Across levels

- **WHEN** a game takes four minutes on Level 0, including the move on, three on Level 1,
  including the move on, and five on Level 2
- **THEN** the end screen shows a time of twelve minutes, with each level's time under it
