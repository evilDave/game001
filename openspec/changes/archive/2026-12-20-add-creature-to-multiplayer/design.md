# Design

## Context

See proposal.md for why. What shapes the approach:

- **The host's browser decides a multiplayer round's shared facts** (`Referee`, behind
  `SharedRound`). Guests ask it and follow its events. The server forwards round messages
  without reading them. Players are friends, so a guest's browser is trusted for its own player.
- **The creature today** (`src/creature.ts`) is one class that does both the thinking and the
  drawing. It roams between random cells, chases one player it can see (20 m, no walls in the
  way), follows that player's trail for 20 s after losing sight of them, and walks from cell
  centre to cell centre. `EscapeRound` moves it only while the player is in control, and ends
  the round when it comes within 1.1 m.
- **Whether a level has the creature** is `LevelConfig.creature` (Level 0 yes, Level 1 no).
  `EscapeRound.start` leaves the creature out entirely on a level without it, and on every
  multiplayer level today (add-level-1 design.md, notes for #13).
- **Other players' positions** come 10 times a second while they move, and are drawn 0.15 s in
  the past, eased between updates (`OtherPoses`). The server's free allowance is 100,000 requests
  a day, with 20 incoming messages counting as one. At 10 updates a second that is about 55
  player-hours a day (add-multiplayer design.md).
- **Rejoining** (#4): the host keeps its round in `localStorage` and carries it on after a
  reload. A guest who comes back gets the round again from the host (`welcome` with `refresh`).
  While the host is away, guests wait on "Waiting for the host…" when they need a decision.
- **Moving on** (#14): when everyone is out of a level that is not the last, the host builds the
  next level on a fresh seed and sends it to everyone, each beside the host.

## Goals / Non-Goals

**Goals:**

- The same creature for everyone in a game: in the same place, doing the same thing.
- Being caught feels fair from the caught player's own screen.
- Single-player plays exactly as before.
- No server change beyond the history's round result.

**Non-Goals:**

- Watching the others after being caught. The caught player waits on the out screen, as a player
  who got out does. Watching a friend could come later.
- More than one creature, or a stronger creature for bigger groups. Tuning stays in config.
- Moving the creature while the host's page is not running (see decision 2).
- Stopping cheating, as before.

## Decisions

### 1. The host's browser moves the creature

The host runs the creature against every player's position and sends where it is to the guests.
Guests only draw it and play its sounds.

- **Why not every browser running its own copy from the seed:** the creature's every choice
  depends on where each player stands at each moment. Browsers hear about each other at different
  times, so copies would drift apart within seconds, and two players would see it in different
  places.
- **Why not the server:** it would put the map and the creature's rules on the server, against
  the plan's aim of a small server that knows nothing about maps. The referee is already written
  so that it could move to the server later. The creature's thinking (decision 3) is kept the same
  way: plain code with no rendering.

### 2. The creature stands still while the host's page does not run

A browser runs nothing for a hidden page. So while the host's tab is hidden, or the host is away
(their place held), the creature stands still for everyone. While the host is away nobody can be
caught (decision 6), and the creature moves on again when the host is back.

- **Why:** this follows from decision 1, and nothing else can move it. A host who releases the
  mouse but keeps the tab in view still moves it, as play goes on for everyone (decision 33).
- **Accepted:** a host who switches tab freezes the creature. The owner and their friends will
  see this in play-testing. If it matters, a later change can move the creature to the server.

### 3. The creature's thinking becomes plain code, with several players to choose from

`src/creature.ts` splits in two:

- **`CreatureMind`**, with no Babylon in it: where it stands and faces, how far it has walked,
  its mode (roaming, chasing, tracking), its path and its trail. Its `update(dt, players)` takes
  the players it may hunt, as a map from an id to a floor position. It returns the id of a player
  it has just spotted, if any.
- **`Creature`** keeps the body (`CreatureBody`) and poses it from the mind's state, or from the
  host's messages on a guest.

The mind chooses whom to hunt (owner's choice, 20 December 2026):

- **Chasing:** among the players it can see (within sight range, no walls in the way), it chases
  the nearest (in a straight line) by the shortest route, as alone. If another becomes the
  nearest, it turns to them. A switch
  counts as spotting that player, for the groan.
- **Tracking:** once it can see nobody, it follows the trail of the last player it chased, for
  `trackSeconds`, as alone.
- **Roaming** otherwise, as alone.

Single-player passes one player, so it behaves exactly as before. Vitest tests cover roaming,
choosing the nearest, switching, tracking and giving up, on small hand-written levels.

### 4. Who it hunts

The host passes the mind every player still inside the level and not away (owner's choice,
20 December 2026). Players out, caught or away are left out:

- **A player who released the mouse, or whose page is hidden, is fair game.** Nobody can pause a
  multiplayer round, and the creature is part of it. Their figure stands where it stood, so the
  creature walks up to it.
- **An away player is ignored.** Their figure is sunk into the floor and they cannot do anything.
- The host uses each guest's last position heard, as it does for passing keys.

### 5. The creature's messages

A new round message, host to every guest:

```ts
{ type: 'creature'; x: number; z: number; yaw: number; walked: number; hunting: boolean; spotted?: PlayerId }
```

- **Sent `CREATURE_CONFIG.multiplayer.updatesPerSecond` times a second, 5 to start with, while
  it moves.** It is sent at once whenever `hunting` changes or it spots someone, and once more
  when a player joins or comes back. A message is about 100 bytes.
- **Why 5 a second, not 10 like players:** it walks at most 2.8 m/s, a third of a player's speed,
  and its jerky steps come from `walked`, not from the updates, so 5 a second still draws it
  smoothly. The creature roams all the time, so it adds as much as one more player who never
  stops walking would at 5 a second: about half a player's share of the free allowance.
- **Guests draw it `CREATURE_CONFIG.multiplayer.drawDelaySeconds` in the past (0.25 s)**, eased
  between messages, as other players are. `walked` is eased too, so the step pose and the tapping
  follow it.
- **`spotted`** is the player it has just spotted, so every browser groans at once (decision 7).
- It goes through `from-host`, which the server forwards without reading. The server needs no
  change for it.

### 6. Being caught is decided on the caught player's own browser

Each browser checks whether its own player is within `catchDistanceMetres` of the creature, as it
draws it. If so, the player is caught at once on their own screen, and a `caught` message goes to
the host. The host's referee then records it and tells everyone (`caught` event), and passes a key
on if needed.

- **Why the player's own browser:** a guest sees the creature a little behind where the host has
  it (the draw delay plus the network's). If the host decided, a guest could be caught while the
  creature still looks a metre away on their screen. Deciding where the player looks keeps it fair
  from their own view, and guests are trusted, as they are for their own position. It mirrors
  escaping: a key holder's pull starts at once, and the host is told.
- **The check runs whenever the player is inside the level, not only while they are in control**
  (decision 4: fair game). A hidden page runs no checks. A player who comes back to a hidden tab is
  caught then, if the creature is on them.
- **Not while the host is away.** The creature stands still then (decision 2), and the host
  cannot be told. The check pauses until the host is back.
- **Not while escaping**, once the pull into the light has started, as alone.
- The host checks its own player the same way, against its own creature.

### 7. Sounds and the map, for each player

Each browser plays the creature's sounds and draws its map dot for its own player, with the
existing code:

- **Tapping:** while it hunts anyone, heard by every player within its hearing range (50 m),
  louder the closer, and muffled through walls. So players hear it hunting a friend nearby.
- **The groan:** when it spots anyone, every player within hearing range hears it, louder the
  closer, at most once every 10 s, as alone.
- **The map:** a red dot only on cells that player has seen, as alone.

### 8. Being caught: out for the level

The owner's choice, 20 December 2026. In `RoundState`, a new set, `caught`, sits beside `escaped`,
with a new event, `{ type: 'caught'; who }`, and `caught` in the snapshot.

- **The caught player** hears the caught crash, with the hum cut, as alone. Then they wait on the
  out screen, titled "It caught you. Waiting for the others…", until the level ends.
- **The others** are told "It caught Sam." and no longer see Sam's figure or map dot.
- **The out screen and the host's list** show a caught player as "caught".
- **A caught key holder's key passes on** (**Amended** by decision 13: only while nobody has got
  out of the level; otherwise the level ends, won). If they held the last key inside and others
  are still inside, a key goes to a random one of them, who is told "It caught Sam, so their key passed to
  you." The same as `left` does today.
- **A level ends when nobody is left inside** (all out or caught):
  - At least one out, and not the last level: the game moves on as today. Everyone still in the
    game, caught players too, arrives beside the host on the next level. `nextLevel()` already
    empties `escaped` and now empties `caught`.
  - At least one out, on the last level: the round is won (decision 9).
  - Nobody out: the round is lost for everyone (decision 9).
- **Superseded** by decision 13: ~~Abandoning still ends the round at once.~~ Leaving keyless
  players behind now wins the level. A caught player is not left behind.
- **A player who leaves the game** is forgotten from `caught` too, as from `escaped`.

### 9. The endings

**Amended** by decision 13: the endings show on live cards headed "You won." or "You lost.", the
abandoned ending is now a win, and a lost round starts again at Level 0. The wording below is
replaced by decision 13's.

`Ending` gains caught players, and one new outcome:

| Ending                                              | Those out see                                                             | The caught see                                              |
| --------------------------------------------------- | ------------------------------------------------------------------------- | ----------------------------------------------------------- |
| Won, nobody caught on the last level                | "Everyone escaped in 4:12." and each level's time (as today)              | (none caught)                                               |
| Won, some caught on the last level                  | "You escaped in 4:12. It caught Sam." and "Score: 2 of 3"                 | "It caught you. The others escaped in 4:12." and the score  |
| Lost: caught, nobody out                            | (none out)                                                                | "It caught everyone." and the round's time                  |
| Abandoned (as today, the score counting the caught) | "You abandoned John. But at least you survived, yay." and "Score: 2 of 4" | "It caught you. The others left John behind." and the score |

- Only the last level's catches show. A player caught on Level 0 who gets out of Level 1 counts
  as escaped: they made it in the end.
- The score is those out of the last level, of everyone in the game at the end.
- "It caught everyone." also ends the round on an earlier level: with nobody out there, nobody
  can move on.

### 10. Choosing whether a round has the creature

The owner's choice, 20 December 2026: the host picks per round, as alone (decision 30).

- **The start screen's "Play with friends" part** gets "Start without the creature" beside
  "Start a multiplayer game". The host's multiplayer end screen gets "Play again without the
  creature" beside "Play again".
- **The choice travels in the round:** `RoundSnapshot` gains `creature: boolean`, so every
  `welcome` (joining, coming back, the next level, playing again) and the host's saved round carry
  it. A guest follows the host's choice. An older saved round without it counts as without the
  creature.
- **On each level** the creature is in the game if the round has it and the level's config does.
  It starts afresh on each level, at least `minStartDistanceMetres` from the host's start (where
  everyone arrives).
- **The admin's dev menu:** on the host, "creature off" plays the round without it for everyone,
  and the creature's tuning (speed, sight, tracking) applies to everyone, since the host moves it.
  On a guest, it changes only what that guest hears.

### 11. Rejoining

- **The host's saved round** gains the creature's position and facing, and how far it has walked,
  saved with the rest at most every second. A host who comes back puts the creature back there,
  roaming. Its chase is forgotten, which is a small mercy after a reload.
- **A guest who comes back** gets `caught` in the snapshot. If caught, they are on the out screen,
  as a player who got out is. The creature's next message puts it where it is.
- **A guest who comes back while the creature is on them** is caught on their first check, as on
  their own screen it has reached them.

### 12. The admin's history

`RoundResult` gains `caught: string[]` (names, as `abandoned` has) on `won` and `abandoned`, and a
new outcome `{ outcome: 'caught'; seconds }` for a round lost to the creature. `server/history.ts`
stores it in a new column, and `cleanRoundResult` accepts it. The admin page shows "won, Sam
caught" and "caught by the creature". Older rows have no caught players.

### 13. How a level ends, on live cards

The owner's feedback after trying it, 20 December 2026. It applies alone and together.

- **A level ends only when it is decided.** It ends when everyone has got out; when someone got
  out and nobody left inside holds a key; or when the creature catches the last player inside.
  Until then, everyone out waits on the level, even when the host is the one out. So when the
  last key holder inside is caught, or leaves the game, after someone got out, the level ends
  there, won (the owner's choice: as long as anyone gets out, the game goes on). Only while
  nobody has got out does their key pass on (decision 8), so the level can still be finished.
- **Won or lost.** A level is won if anyone got out of it, whoever was caught or left behind.
  Leaving someone behind is a win: the `abandoned` ending goes, and a won ending names who was
  left behind on the last level. A level is lost when nobody got out (everyone inside caught).
- **A won level that is not the last** shows a "You won." card for `cards.levelWonSeconds`, with
  how it went as each player sees it, then the next level's name in the white. Everyone moves on,
  those caught or left behind included.
- **The last level won** shows a "You won." card with the round's time, each level's time and the
  score. It stays. The pause screen (Esc) has Play again and Play again without the creature,
  alone or for the host; guests' card says they are waiting for the host.
- **A lost round** shows a "You lost." card for `cards.lostSeconds`, then the first level's name
  in the white, and the round starts again there, the clock from 0 and the creature as chosen
  (the host starts it for everyone, and reports the lost round to the history). This is the only
  time the first level's name shows at the start of a round.
- **The cards are live.** They show in a panel over the game, which stays in view. The mouse stays
  captured and the player is held where they stand, with no pause screen and no buttons. Esc opens
  the pause screen over the card, which hides under it. The waiting card (who is out, caught or
  inside) is the same kind of card. The hum stays faded out while a card shows.
- **The history** reports a round won leaving some behind as before (its `abandoned` result), and
  the admin page words it as a win with those left behind. A lost round reads "lost, all caught".
- **A host's saved round** with the old abandoned ending is read as a win.

### 14. Seeing who holds a key

The owner's request, 20 December 2026, so players can tell whether a key has passed between them.

- **A key in the right hand.** Each other player's figure holds a small key in its right hand
  while that player holds a key: a ring with a shaft and two teeth, larger than life and never
  darker than `figure.key.minLight`, so it shows in the dark stretches. A player's own key is
  still the icon on the screen.
- **Both hear a key change hands.** When a key is copied by touch, the giver hears the same
  pickup sound as the one given it.

## Risks / Trade-offs

- **The host switching tab freezes the creature for everyone** (decision 2). → Accepted for now.
  The fix is the creature on the server, which is a bigger change.
- **A guest's creature lags the host's by 0.25 s plus the network**, so a guest has a little more
  room than the host before being caught (about 0.7 m at hunting speed). → Accepted: fairness
  from each player's own view matters more than exact sameness. The delay is config.
- **More messages:** about half a player's worth of the free allowance per game with the
  creature. → The rate is config, and messages stop while it stands still.
- **The creature chases the host's idea of where a guest is**, up to 0.1 s old. → The same as for
  passing keys. Its speed is a third of a player's, so it cannot matter.
- **A caught player waits with nothing to do** until the others finish the level. → Levels take a
  few minutes. Watching the others is a possible later change.

## Migration Plan

`PROTOCOL_VERSION` goes up, so a page open from before the deploy is told to reload. The server is
deployed with the game, for the history's new column (added if missing, as the history's other
columns are). Old rows have no caught players and show as before. A host round saved by the old
version is still read, without the creature. Rolling back is reverting the commit. The extra
column is left alone.

## Open Questions

None. The owner agreed these with the change as written (20 December 2026):

- The ending texts in decision 9, and "It caught Sam." for the others.
- Tapping heard by everyone in range while it hunts anyone, not only by the player it hunts
  (decision 7).
- 5 creature updates a second, drawn 0.25 s in the past (decision 5).
- Only the last level's catches show in the ending (decision 9).
- Changing target to the nearest player at any moment, groaning on each switch (decision 3). The
  groan's 10 s cooldown stops it repeating.
