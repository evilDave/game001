# Tasks

Each group ends in something that can be checked: tests (`npm test`), or something to try locally
on the dev server (`npm start`). To try it, use two Chrome profiles, `game001-host` and
`game001-guest`, and a private window for a third player. For the creature, start on Level 0 with
the dev menu's small test map, so it is found quickly.

**Order.** Groups 1 and 2 are plain logic with tests and can be built in either order. Then
messages and the choice (3), the shared creature (4), being caught (5), rejoining (6), the
history (7) and the docs (8).

**Check-in.** After group 4, stop and hand over for the owner to try the shared creature with two
players (it moves, is seen and heard by both, and chases the nearest) before catches are built.
**Amended** 20 December 2026: catches (group 5) and saving the creature with the host's round
(6.1) share code with group 4, so they were built before the check-in too, and the check-in
covers them. The history (group 7) was built early, as the new round result would not
typecheck on the server without it.

## 1. The creature's thinking, as plain code

- [ ] 1.1 Split `src/creature.ts` into `CreatureMind` (no Babylon: position, facing, walked
      metres, mode, path, trail, the last player chased) and `Creature` (the body, posed from a
      mind or from the host's messages). Single-player passes one player with a fixed id. Verify
      `npm run typecheck` passes and single-player plays as before: roaming, the groan, chasing,
      tracking, being caught.
- [x] 1.2 Give `CreatureMind.update(dt, players)` a map of players and make it chase the nearest
      one it can see, switch to a nearer one, report whom it spotted (a switch counts), and track
      the last one chased. Verify with Vitest tests on small hand-written levels: roams with
      nobody in sight, chases the nearer of two, switches when the other comes nearer, tracks the
      last one chased once nobody is in sight, gives up after `trackSeconds`.

## 2. Being caught, in the round's rules

- [x] 2.1 Add `caught` to `RoundState` and its snapshot, the `caught` event, and `creature:
boolean` to the snapshot (missing counts as false). `nextLevel()` empties `caught` and keeps
      `creature`; `forget` removes a player from `caught`. Verify with Vitest tests.
- [x] 2.2 Add `Referee.caught(who, seconds)`: ignored unless `who` is inside. It records the catch,
      passes a key on if `who` held the last one inside (a `key-passed` event saying why), and
      ends the level when nobody is left inside: moves on, wins (with the caught names on the
      last level) or loses (`caught` outcome) as design.md decisions 8 and 9 say. `escape` and
      `left` count caught players as not inside. The abandoned ending lists the caught. Verify
      with Vitest tests for each case in decision 9's table, and for a caught key holder.
- [x] 2.3 Extend `endingText` and `roundResult` (`src/multiplayer/ending.ts`) for the caught, with
      every text in `src/config/multiplayer.ts`. Verify with Vitest tests of the text each player
      sees in each ending.

## 3. Messages and the choice

- [x] 3.1 Add the `creature` round message (host to guests) and the `caught` request (guest to
      host) to `src/multiplayer/roundMessages.ts`, and `caught: string[]` and the `caught`
      outcome to `RoundResult` in `shared/protocol.ts`. Raise `PROTOCOL_VERSION` to 5. Verify
      `npm run typecheck` passes for the game and the server.
- [x] 3.2 Add `CREATURE_CONFIG.multiplayer` (`updatesPerSecond`, `drawDelaySeconds`, with units)
      and the new texts (the start and play-again buttons, "It caught Sam.", the key passed on,
      the out screen's title and its "caught" line, the host's list's "caught", and the endings).
      Verify no new number or text is written anywhere else (grep the diff).
- [x] 3.3 Add "Start without the creature" to the start screen's "Play with friends" part, and
      "Play again without the creature" to the host's multiplayer end screen. The choice goes into
      the round's snapshot, and so into every `welcome` and the host's saved round. Verify by
      starting a game each way: the host's snapshot (console) says so, and a guest who joins
      gets the same.

## 4. One creature for everyone

- [x] 4.1 On the host, on a level with the creature in a round that has it, run the mind with every
      player inside and not away (the host as it stands, guests as last heard), as design.md
      decision 4 says. Send the `creature` message as decision 5 says. Verify in the guest's
      console that about 5 messages a second arrive while it walks, at once when it starts
      hunting, and none while it stands still.
- [ ] 4.2 On a guest, draw the creature from the host's messages, eased `drawDelaySeconds` in the
      past, with its steps from the eased `walked`. Play its tapping and groan, and show its map
      dot, for the guest's own player (decision 7). Verify with two players: both see it in the
      same place walking smoothly, both hear it groan when it spots either of them, and each
      sees its dot only on cells they have seen.
- [ ] 4.3 Start it afresh on each level that has it, and not at all on one without it or in a
      round without it. Verify by getting out of Level 0 together: no creature on Level 1. Verify
      a round started without it has none on Level 0, for host and guest.
- [ ] 4.4 Verify the hunting rules with two players: it chases the nearer; a player who presses
      Esc in its sight is chased; a guest whose connection is cut (DevTools, Offline) is ignored;
      the creature stands still for the guest while the host's tab is hidden.

## 5. Being caught

- [ ] 5.1 Each browser checks its own player against the creature as it draws it, whenever the
      player is inside and not escaping, in or out of control, and not while the host is away
      (design.md decision 6). Caught: the caught sound, then the out screen with its own title,
      and a `caught` request to the host (the host decides at once for itself). Verify: a guest
      who walks into it is caught on their screen at once, and the host's screen shows them
      gone.
- [ ] 5.2 Carry out the `caught` event: the notice for the others, the figure and map dot gone,
      the key passed on, the out screen and the host's list showing "caught", and the endings.
      Verify with three players: one caught, two get out of Level 0, and all three arrive on
      Level 1. Verify the creature catching both of two players ends the round with "It caught
      everyone." for both.
- [ ] 5.3 **Superseded** by decision 13 (no abandoned ending; ending texts tested in 9.2).
      ~~Verify an abandoned ending with a caught player: the caught one sees that it caught them
      and who was left behind, and the score counts them.~~

## 6. Rejoining

- [x] 6.1 Save the creature's position, facing and walked metres with the host's round, and put it
      back, roaming, when the host carries the round on. Verify by reloading the host while the
      creature is in view of the guest: it stands where it was, and walks on, for both.
- [ ] 6.2 Verify a caught guest who reloads is back on the out screen, as caught, and that a guest
      who comes back is sent the creature's position at once.

## 7. The admin's history

- [x] 7.1 Store a round's caught players and the `caught` outcome in `server/history.ts` (a new
      column, added if missing), accept them in `cleanRoundResult`, and add them to
      `shared/admin.ts`. Verify with a Vitest test of `cleanRoundResult` for each outcome, and
      that old rows still read.
- [x] 7.2 Show them on the admin page. Verify on the local admin page that a round won with
      someone caught and a round lost to the creature show as such.

## 9. How a level ends, on live cards (design.md decision 13)

Added 20 December 2026, from the owner's try of groups 1 to 7.

- [x] 9.1 Referee: a level ends when someone got out and nobody inside holds a key, as won; leaving
      someone behind is a win; the abandoned ending goes. Verify with referee tests.
- [x] 9.2 Ending texts: "You won." and "You lost." with each player's view of how the level or
      round went. Verify with tests of endingText and levelWonText.
- [x] 9.3 The live card in place of the end and out screens: the mouse stays captured, the player
      is held, and the card hides under the pause screen. Verify in the browser.
- [x] 9.4 Multiplayer: the waiting card, then the won card, then the next level's name; the won
      card on the last level stays, with the host's Play again on the pause screen. Verify with
      scripted guests.
- [x] 9.5 A lost round: the lost card, then the first level's name, then a new round for everyone.
      Verify with a host reload of a lost round.
- [x] 9.8 The last key holder inside caught or leaving after someone got out ends the level, won;
      the key passes on only while nobody is out. Verify with referee tests.
- [ ] 9.6 Alone: the lost card and the start again on Level 0, and the won card with Play again on
      the pause screen. Verify by hand.
- [x] 9.7 The admin history words a round left behind as won, and a lost one as lost. A host's
      saved abandoned ending is read as won.

## 10. Seeing who holds a key (owner's request, 20 December 2026)

- [x] 10.1 A key in each other player's figure's right hand while they hold one, its size, colour
      and least light in config. Verify in the browser with a scripted guest.
- [x] 10.2 The key sound for the player giving a copy, as well as the one given it.

## 8. Docs and checks

- [x] 8.1 Update `docs/design.md`: decisions 25, 26, 30, 31, 33, 34 and 43 for the creature in
      multiplayer, a new decision for this change (with the owner's choices and their reasons),
      milestone 6 and "Later". Verify by reading them against this change's design.md.
- [x] 8.2 Run `npm run lint`, `npm run typecheck`, `npm run format:check` and `npm test`. Verify
      all pass.
