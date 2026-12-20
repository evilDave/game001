# Tasks

Each group ends in something that can be tried locally on the dev server (`npm start`), with two
Chrome profiles, `game001-host` and `game001-guest`, and a private window for a third player.
**Amended** 19 December 2026: two tabs of one browser are now one player, as the place belongs to
the browser (design.md decision 1).

**Order.** Group 1 first, then the server (group 2), then the session (group 3), then the round:
guests (group 4) before the host (group 5). Group 6 (the host's list, added) follows, and group 7 is last.

**Check-in.** After group 3, stop and hand over for the owner to try reloads and dropped
connections, for a guest and for the host, before building groups 4 and 5 (agreed in the plan's
review, 19 December 2026). Until group 5, a host who comes back is back in the game but its
round is not restored yet. To try the hold running out without
waiting the whole hold, set `awayHoldSeconds` lower locally, and do not commit it.

**After the check-in** (19 December 2026) the owner asked for the amendments in design.md's
context: tasks 3.5 to 3.7 and group 6 are added, and the build goes on to the end with one
hand-over.

## 1. Messages and settings

- [x] 1.1 Add the new messages and fields (`secret` on `started` and `accepted`, `away` on
      `accepted`, `rejoined`, `player-away`, `player-back`, `replaced`, `leave`), the `place-gone`
      refusal, the `rejoin` socket parameter and `SHARED_RULES.awayHoldSeconds` to
      `shared/protocol.ts`, and raise `PROTOCOL_VERSION` to 3. Verify `npm run typecheck`
      passes for the game and the server, and an open page from before the change is told to
      reload.
- [x] 1.2 Add `retrySeconds`, `saveSeconds`, the `sessionStorage` keys and every new text to
      `src/config/multiplayer.ts`, with units noted. Verify no new number or text is written
      anywhere else (grep the diff).

## 2. Server: held places

- [x] 2.1 Give each place a random secret, kept on the socket's attachment and sent in `started`
      and `accepted`. Act on `leave` at once, as a close is handled today. Verify in the browser
      console that the host and a guest each get a different secret, and that a guest sending
      `leave` is gone from the others at once.
- [x] 2.2 Hold a place when a host's or guest's socket closes without `leave`: - store the player, with their browser identifier, in the game's storage and tell the others `player-away`; - set the alarm for the hold's end; on the alarm, a guest leaves as today and a host ends
      the game, recorded in the history with the browser identifier; - count held places for the player limit, names taken, and whether the game is running.

      Verify by closing a guest's tab: the others get `player-away`, then `player-left` when the
      hold runs out. Closing the host's tab ends the game only when the hold runs out. A name of
      an away player is refused as taken.

- [x] 2.3 Accept a connection with `join` and `rejoin`: - in the Worker and the registry, check it as for a join, counting a wrong secret as a
      wrong code; - in the game, take the place over (closing an old connection with `replaced`), keeping the identity the player joined with, tell the
      others `player-back`, send `rejoined`, and send a returning host `join-request` again for
      everyone waiting; - refuse an unknown secret as `place-gone`.

      Verify each from the console: a held place, a live place (the old socket gets `replaced`),
      a wrong secret, and a returning host with a player waiting.

- [x] 2.4 Admin: - add `awayUntil` to the running games' players, and show "away, N s left" on the page; - make removing an away player end their held place (recorded as "removed"); - make blocking an address end held places from it; - make the registry's check for hostless games count a held host.

      Update README.md's admin section. Verify against a local game with a guest's tab closed:
      the mark shows, then removing them makes their secret fail.

## 3. Game: coming back

- [x] 3.1 Keep the tab's record (code, secret, role, number, name, hold end) in `sessionStorage`:
      write it on `started`, `accepted` and `rejoined`, and clear it on leaving and on any end.
      Verify in the console's storage view that two tabs hold different records, and that "Leave
      game" clears it.
- [x] 3.2 Make the session reconnect: on a lost transport while in the game, retry with the
      record every `retrySeconds` until the hold ends, reporting reconnecting, reconnected, or
      lost. Track away players from `player-away` and `player-back`. Verify by switching a tab's
      network off in the browser's developer tools for 10 seconds, then on: the session comes back
      by itself. Switched off past the hold, it ends as lost.
- [x] 3.3 In the lobby and the game: - the notices "Sam lost connection…" and "Sam is back."; - the "Reconnecting…" screen, holding the player still, with "Leave game"; - "Leave game" on the multiplayer pause screen; - `pagehide` only closing the connection; - at start-up, a saved record shows "Rejoining…" and connects; - `place-gone` shows its message, then the join screen with the code (guest) or "The game is
      over" (host); - `replaced` shows "This game was opened in another tab."

      Verify each with two tabs, including duplicating a tab and reloading after the hold has
      run out.

- [x] 3.4 Record the session decisions in docs/design.md: a new row, and decision 32's "leaving
      the page leaves the game" changed. Verify they match `specs/multiplayer-session/spec.md`.

- [x] 3.5 **Added:** keep the place in `localStorage` (one per browser) instead of
      `sessionStorage`, so a new tab or a reopened browser comes back to it, and the newest tab
      takes it over. Raise `awayHoldSeconds` to 300. Verify with two Chrome profiles: closing the
      guest's browser and opening the game again puts them back in; the same for the host, who
      keeps the code and the guests; a second tab of one profile takes the place over.
- [x] 3.6 **Added:** the heartbeat (design.md decision 15): `ping` every `heartbeatSeconds`,
      answered by the server's automatic response; nothing heard for `heartbeatTimeoutSeconds`
      ends the transport as lost. The server, when awake, closes a player's connection silent for
      longer and holds their place. Act on the browser's `offline` and `online` events, and back
      off between tries up to `retryMaxSeconds`. Verify with DevTools' Offline setting: the guest
      sees "Reconnecting…", the host sees "lost connection…", and both are back when it is
      switched off.
- [x] 3.7 **Added:** record the amended decisions (the place in the browser, 5 minutes, the
      heartbeat) in docs/design.md, and testing with two profiles in README.md.

## 4. Round: guests

- [x] 4.1 Give the referee an away set that `touches` leaves out, and a way to restore a round
      from its players and a snapshot. Make sure an away player inside keeps a round from being
      won. Verify each by driving the referee from the console: an away player gets no copy by
      touch; a restored round decides as the original would.
- [x] 4.2 Send a `welcome` with `refresh` to a guest who comes back, with their last heard pose as
      `stand`. On the guest, apply a refresh in place when the same map is built, or build it
      and stand there. Then: - a guest holding a key gets it back, without the pickup sound; - a guest who is out is on the out screen; - an ended round shows its own ending.

      Keep an away player's figure where it stood, sunk into the floor and flickering
      (design.md decision 14, every value in `src/config/multiplayer.ts`), rising again when
      they are back. Verify by reloading a guest who holds a key,
      one who is out, and one whose round ended while they were away.

- [x] 4.3 While the host is away, hold a guest on "Waiting for the host…" (with "Leave game")
      instead of sending a request to the host: taking the key, walking into the crack, or a
      bump. Let them go on the host's refresh, and try the escape again if they are still at the
      crack. Verify with the host's tab closed: a guest walking into the crack with a key waits,
      and is pulled through once the host's tab is back.
- [x] 4.4 Record the round decisions for returning guests in docs/design.md. Verify they match
      `specs/multiplayer-round/spec.md`.

## 5. Round: the host

- [x] 5.1 Run a multiplayer round's clock from a wall-clock start, and save the host's round to
      `localStorage` (**Amended**, was `sessionStorage`) (map, start, referee, the host's pose) on every decision, and the pose at
      most every `saveSeconds`. Verify in the console's storage view that it changes as the key
      is found and copied, and that single-player saves nothing.
- [x] 5.2 After a host's `rejoined`: - rebuild the saved map, restore the referee, run the clock from the saved start, and stand
      where the host stood; - send every guest a refresh, without sending `round-started` again; - with no readable saved round, start a new round for everyone instead (which does send `round-started`).

      Verify by reloading the host three minutes into a round with the key found and a guest
      waiting at the crack. The host has their key by the crack's wall, the guest is let through,
      and the end time counts from the round's real start. The admin's history shows
      one round, not two.

- [x] 5.3 Record the host's saved round and the host's-round-wins decision in docs/design.md.
      Verify they match the specs.

## 6. The host's list of players (added 19 December 2026)

- [x] 6.1 On the host's pause screen, under the invite code, list the players (design.md
      decision 16): name and colour, connected or "away, m:ss left", inside with or without a
      key, or out; then those asking to join, with Yes and No. Keep it current while open.
      Verify with a guest connected, one away, one out, and one asking to join.
- [x] 6.2 Kick and ban (decision 17): `kick { id, ban }` from the host; the server removes the
      guest, connected or held, tells them `removed` with `by: 'host'`, records it in the history,
      and for a ban refuses their browser (or address) as `banned` from then on. Two clicks for
      each. Verify a kicked guest can ask again, a banned one is refused without the host being
      asked, and a kicked away guest coming back is told their place has gone.
- [x] 6.3 Teleport (decision 17): "Bring to me" sends the guest `teleport` to a clear spot
      beside the host, with a notice; "Go to them" moves the host beside the guest. Offered only
      for a connected guest inside. Verify both.
- [x] 6.4 Record decisions 16 and 17 in docs/design.md, and the host's list in README.md if it
      describes multiplayer controls. Verify they match the session spec.

## 7. Whole check

- [ ] 7.1 Locally with two profiles and a private window, one of them in touch mode: play the scenarios of all three
      delta specs, including the host and a guest away at once, and note anything that differs.
- [ ] 7.2 After the owner deploys: reload a guest on an iPad mid-round, and reload the host.
      Verify both come back into the same round.
- [x] 7.3 Run `npm run lint`, `npm run typecheck`, `npm run format:check` and
      `npx openspec validate add-rejoining --strict`. Verify all pass.

## Workflow follow-up

- `add-multiplayer` and `add-admin-visitors` are archived, so this change's deltas apply to their
  specs.
- Archive this change in the commit that ships it (the way of working).
