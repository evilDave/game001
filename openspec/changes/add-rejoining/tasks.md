# Tasks

Each group ends in something that can be tried locally, with two or three tabs on the dev server
(`npm start`). Two tabs of one browser are two players, as each keeps its own place (design.md
decision 1).

**Order.** Group 1 first, then the server (group 2), then the session (group 3), then the round:
guests (group 4) before the host (group 5). Group 6 is last. To try the hold running out without
waiting a minute, set `awayHoldSeconds` lower locally, and do not commit it.

## 1. Messages and settings

- [ ] 1.1 Add the new messages and fields (`secret` on `started` and `accepted`, `away` on
      `accepted`, `rejoined`, `player-away`, `player-back`, `replaced`, `leave`), the `place-gone`
      refusal, the `rejoin` socket parameter and `SHARED_RULES.awayHoldSeconds` to
      `shared/protocol.ts`, and raise `PROTOCOL_VERSION` to 3. Verify `npm run typecheck`
      passes for the game and the server, and an open page from before the change is told to
      reload.
- [ ] 1.2 Add `retrySeconds`, `saveSeconds`, the `sessionStorage` keys and every new text to
      `src/config/multiplayer.ts`, with units noted. Verify no new number or text is written
      anywhere else (grep the diff).

## 2. Server: held places

- [ ] 2.1 Give each place a random secret, kept on the socket's attachment and sent in `started`
      and `accepted`. Act on `leave` at once, as a close is handled today. Verify in the browser
      console that the host and a guest each get a different secret, and that a guest sending
      `leave` is gone from the others at once.
- [ ] 2.2 Hold a place when a host's or guest's socket closes without `leave`: - store the player in the game's storage and tell the others `player-away`; - set the alarm for the hold's end; on the alarm, a guest leaves as today and a host ends
      the game; - count held places for the player limit, names taken, and whether the game is running.

      Verify by closing a guest's tab: the others get `player-away`, then `player-left` when the
      hold runs out. Closing the host's tab ends the game only when the hold runs out. A name of
      an away player is refused as taken.

- [ ] 2.3 Accept a connection with `join` and `rejoin`: - in the Worker and the registry, check it as for a join, counting a wrong secret as a
      wrong code; - in the game, take the place over (closing an old connection with `replaced`), tell the
      others `player-back`, send `rejoined`, and send a returning host `join-request` again for
      everyone waiting; - refuse an unknown secret as `place-gone`.

      Verify each from the console: a held place, a live place (the old socket gets `replaced`),
      a wrong secret, and a returning host with a player waiting.

- [ ] 2.4 Admin: - add `awayUntil` to the running games' players, and show "away, N s left" on the page; - make removing an away player end their held place (recorded as "removed"); - make blocking an address end held places from it; - make the registry's check for hostless games count a held host.

      Update README.md's admin section. Verify against a local game with a guest's tab closed:
      the mark shows, then removing them makes their secret fail.

## 3. Game: coming back

- [ ] 3.1 Keep the tab's record (code, secret, role, number, name, hold end) in `sessionStorage`:
      write it on `started`, `accepted` and `rejoined`, and clear it on leaving and on any end.
      Verify in the console's storage view that two tabs hold different records, and that "Leave
      game" clears it.
- [ ] 3.2 Make the session reconnect: on a lost transport while in the game, retry with the
      record every `retrySeconds` until the hold ends, reporting reconnecting, reconnected, or
      lost. Track away players from `player-away` and `player-back`. Verify by switching a tab's
      network off in the browser's developer tools for 10 seconds, then on: the session comes back
      by itself. Switched off past the hold, it ends as lost.
- [ ] 3.3 In the lobby and the game: - the notices "Sam lost connection…" and "Sam is back."; - the "Reconnecting…" screen, holding the player still, with "Leave game"; - "Leave game" on the multiplayer pause screen; - `pagehide` only closing the connection; - at start-up, a saved record shows "Rejoining…" and connects; - `place-gone` shows its message, then the join screen with the code (guest) or "The game is
      over" (host); - `replaced` shows "This game was opened in another tab."

      Verify each with two tabs, including duplicating a tab and reloading after the hold has
      run out.

- [ ] 3.4 Record the session decisions in docs/design.md: a new row, and decision 32's "leaving
      the page leaves the game" changed. Verify they match `specs/multiplayer-session/spec.md`.

## 4. Round: guests

- [ ] 4.1 Give the referee an away set that `touches` leaves out, and a way to restore a round
      from its players and a snapshot. Make sure an away player inside keeps a round from being
      won. Verify each by driving the referee from the console: an away player gets no copy by
      touch; a restored round decides as the original would.
- [ ] 4.2 Send a `welcome` with `refresh` to a guest who comes back, with their last heard pose as
      `stand`. On the guest, apply a refresh in place when the same map is built, or build it
      and stand there. Then: - a guest holding a key gets it back, without the pickup sound; - a guest who is out is on the out screen; - an ended round shows its own ending.

      Keep an away player's figure where it stood. Verify by reloading a guest who holds a key,
      one who is out, and one whose round ended while they were away.

- [ ] 4.3 While the host is away, hold a guest on "Waiting for the host…" (with "Leave game")
      instead of sending a request to the host: taking the key, walking into the crack, or a
      bump. Let them go on the host's refresh, and try the escape again if they are still at the
      crack. Verify with the host's tab closed: a guest walking into the crack with a key waits,
      and is pulled through once the host's tab is back.
- [ ] 4.4 Record the round decisions for returning guests in docs/design.md. Verify they match
      `specs/multiplayer-round/spec.md`.

## 5. Round: the host

- [ ] 5.1 Run a multiplayer round's clock from a wall-clock start, and save the host's round to
      `sessionStorage` (map, start, referee, the host's pose) on every decision, and the pose at
      most every `saveSeconds`. Verify in the console's storage view that it changes as the key
      is found and copied, and that single-player saves nothing.
- [ ] 5.2 After a host's `rejoined`: - rebuild the saved map, restore the referee, run the clock from the saved start, and stand
      where the host stood; - send every guest a refresh; - with no readable saved round, start a new round for everyone instead.

      Verify by reloading the host three minutes into a round with the key found and a guest
      waiting at the crack. The host has their key by the crack's wall, the guest is let through,
      and the end time counts from the round's real start.

- [ ] 5.3 Record the host's saved round and the host's-round-wins decision in docs/design.md.
      Verify they match the specs.

## 6. Whole check

- [ ] 6.1 Locally with three tabs, one of them in touch mode: play the scenarios of all three
      delta specs, including the host and a guest away at once, and note anything that differs.
- [ ] 6.2 After the owner deploys: reload a guest on an iPad mid-round, and reload the host.
      Verify both come back into the same round.
- [ ] 6.3 Run `npm run lint`, `npm run typecheck`, `npm run format:check` and
      `npx openspec validate add-rejoining --strict`. Verify all pass.

## Workflow follow-up

- Archive `add-multiplayer` before this change, so this change's deltas apply to its specs.
- Archive this change once the owner is happy with it on the live site.
