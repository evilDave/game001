# Design

## Context

See proposal.md for why. What the code does today (after `add-multiplayer`):

- **Server:** one `Game` object per running game (`server/game.ts`). Everything it knows about a
  player is kept on their WebSocket (its attachment). When a socket closes, the player is gone at
  once: a guest's departure is announced, and the host's ends the game. Nothing about a player
  outlives their connection.
- **Game:**
  - one `Session` per game (`src/multiplayer/session.ts`) over one `WebSocketTransport`; when the
    transport ends, the session is over;
  - the lobby (`src/multiplayer/lobby.ts`) leaves the game on `pagehide`, so a reload is a
    departure;
  - the host's browser keeps the round only in memory: the referee, the round state, and the clock
    (`performance.now()`, which restarts with the page).
- **Identities:** the browser identifier (`localStorage`) is shared by every tab of a browser and
  is sent only when starting a game. Two tabs of one browser are the normal way to try
  multiplayer locally.

The owner's decisions, from the conversation of 18 December 2026:

- the place is held, for host and guests alike;
- a player back in time is not asked about again;
- the host's round wins when the host comes back;
- guests freeze only when they need the host;
- a host who reloads continues the same round;
- the game reconnects by itself;
- one hold time for everyone, 60 seconds.

## Goals / Non-Goals

**Goals:**

- A reload, a network blip or a suspended page costs a player at most a few seconds, and nobody
  else anything beyond a notice.
- The host's browser stays the one authority on the round (add-multiplayer decision 1), also
  across its own reload.
- Everything is decided in plain, testable pieces: the server's places, the session's retrying,
  the referee's restore.

**Non-Goals:**

- Taking a place over on another device or in another browser. The place belongs to the tab.
- Moving the round's authority to the server or to a guest while the host is away. The round
  simply waits for the host where it must.
- Keeping a game alive past the hold time without its host.
- Recording "away" and "back" in the admin's history. Only a held place that runs out is
  recorded, as "left".

## Decisions

### 1. A place has a secret, kept in the tab

When the server lets a player in, it gives them a random secret for their place: in `started` to
the host, and in `accepted` to a guest. The browser keeps a small record in `sessionStorage`: the
code, the secret, its role, its number and name, and when the hold would run out. Coming back
means connecting with the code and the secret.

- **Why `sessionStorage`:** it survives a reload and a tab the browser discarded and brought
  back. It is separate for every tab, so two tabs on one machine stay two players. It is gone
  when the tab closes.
- **Why not the browser identifier:** it is shared by every tab of the browser, so the two-tab
  local test could not work. It is also not secret: it is kept for the admin's history.
- **Two connections for one place:** a new connection with the right secret takes the place
  over, and the server closes the old one with a `replaced` message. This covers a reload whose
  old connection the server has not seen close yet. It also covers a duplicated tab, which
  copies `sessionStorage`; that old tab shows "This game was opened in another tab."

### 2. The server keeps held places in the game's storage

The `Game` object gets an "away" state for a player. When a host's or guest's socket closes
without a `leave` message, the object:

- stores the player (number, name, role, address, secret, hold end) in its durable storage;
- tells the others `player-away`;
- sets its alarm for the earliest hold end.

On the alarm, an expired guest leaves as today (`player-left`, recorded as "left"), and an expired
host ends the game ("host-left"). A rejoin within the time:

- moves the player back onto their new socket;
- deletes the stored entry;
- tells the others `player-back`;
- sends the player `rejoined`: the code, their number, the players, and who is away.

The storage is needed because the object rests between messages, and a closed socket's
attachment is gone with it. "Players in the game" (for the player limit, names taken, the
admin's list, and whether the game is running) now counts held places too.

- **Alternative:** keep the socket's attachment alive. Rejected, because a closed socket cannot
  be kept.

### 3. Connecting to come back

Connecting to come back uses a new socket parameter, `rejoin=<secret>`, with `join=<code>`.

- **The Worker and the registry** check it as for a join: the block list, the per-address limits,
  and the game's existence. A game whose host is away is still running.
- **A wrong or out-of-date secret** is refused with a new reason, `place-gone`, and counts as a
  wrong code against the address's limit, so secrets cannot be guessed.
- **A blocked address** is refused as today. Blocking removes held places from that address too.

### 4. Message changes

- **Server to game:**
  - `started` and `accepted` gain `secret`;
  - `accepted` gains `away: PlayerId[]`;
  - new messages: `rejoined { code, you, players, away }`, `player-away { id }`,
    `player-back { id }` and `replaced`.
- **Game to server:** new message `leave`, for leaving on purpose. The server acts on it as on a
  close today: at once, with no place held.
- **Shared rule:** new `SHARED_RULES.awayHoldSeconds = 60`, so the server's hold and the game's
  retrying agree.
- **Refusal:** new reason `place-gone`.
- **Version:** `PROTOCOL_VERSION` goes to 3.
- **A host who comes back** is sent `join-request` again for everyone still waiting, since a
  reloaded host has forgotten them.

### 5. The session reconnects; the transport stays one connection

`WebSocketTransport` is unchanged: one socket, ended once. The `Session` owns coming back:

- when its transport ends `lost` while the player is in the game, it opens a new transport with
  the rejoin request;
- it retries every `retrySeconds` (configurable, 2 seconds) until the hold runs out;
- it reports `reconnecting` and `reconnected`, then `ended` with `lost` if the hold runs out;
- a refusal (`place-gone`, or `not-found` once the game is gone) ends it at once.

Keeping this out of the transport keeps the transport interface (add-multiplayer decision 2) as
simple as it is, and any later transport gets reconnecting for free.

### 6. Who is away, in the game

`Session.players` marks away players, and the session reports `playerAway` and `playerBack`.

- **Lobby notices:** "Sam lost connection…" and "Sam is back."
- **Figures:** an away player's figure is not cleared. Their poses are kept, so it stands where
  it was.
- **Referee:** tracks the away set. `touches` leaves away players out (spec: no copies by touch).
  `left` is only called when the server reports a held place has run out.
- **Inside or out:** an away player still counts as inside or out, as they stand. So a round is
  not won while a player is away inside; it waits for them, or for their hold to end.

### 7. Guests and an away host

`SharedRound` asks whether the host is away before any request to the host: taking the key, the
escape, and a bump. If the host is away, it does not send the request. Instead it asks the game
to hold the player on the "Waiting for the host…" screen, which has a "Leave game" button.

Touch copies need nothing: only the host's browser works them out. An escape is caught before
the pull into the light starts. Without that, a guest could be pulled out without the host
knowing.

When the host is back, the guest is let go. If the guest is still at the crack, the escape is
tried again: reaching the exit only counts when the player arrives, so otherwise they would have
to step back and in again.

### 8. Bringing a guest into line: the welcome, again

The host already sends a `welcome` (map, time, stand, round snapshot) to a new guest and on
playing again. It now also sends it:

- to a guest who comes back (on `player-back`);
- to every guest when the host itself comes back.

The welcome gains `refresh: true`. A guest receiving a refresh:

- **with the same map already built:** keeps their world and their position, and only replaces
  the round's shared state, which gives or takes this player's key, the crack, out or in, and
  the ending;
- **without it** (a reloaded guest): builds the map and stands where the welcome says.

For a returning guest, the host fills `stand` from the last pose it heard from them, so they are
back where they were. Its round snapshot already carries holders, escaped and the ending; the
guest's own state is derived from it:

- holding a key → the key, without the pickup sound;
- out → the out screen;
- ended → that ending's end screen, not "You joined after the round ended".

This follows the owner's rule that the host's data wins.

### 9. The host's round is saved in the tab

The host's page writes its round to `sessionStorage`:

- the seeded map;
- the round's start as a wall-clock time (`Date.now()`);
- the referee's players and state;
- the host's own pose.

It writes whenever the referee decides something, and the pose at most every `saveSeconds`
(configurable, 1 second). After a reload, a host whose `rejoined` arrives:

- rebuilds that map;
- restores the referee;
- runs the clock from the saved start;
- stands where it stood;
- sends every guest a refresh (decision 8).

The round clock moves from `performance.now()` to a wall-clock start for multiplayer rounds, so
it survives the reload (spec: real time). Single-player is unchanged.

If the saved round is missing or unreadable, the host starts a new round for everyone, as on
playing again, rather than leaving the game stuck.

### 10. Leaving the page no longer leaves the game

The `pagehide` handler now only closes the connection. The server sees a close without `leave`
and holds the place, so a reload and a closed tab look the same to it. A closed tab's player shows
as "lost connection" and is gone after 60 seconds.

A page the browser kept (the back/forward cache) and brings back reloads itself as today. It
then comes back through its saved record. Leaving on purpose uses the "Leave game" button, on the
multiplayer pause screen and on the reconnecting and waiting screens.

### 11. On the page at start-up

Before showing the start screen, the lobby looks for the tab's saved record:

- **Record within its hold time:** the page shows "Rejoining…" and connects with the secret.
- **Refused as `place-gone`:**
  - a guest sees "Your place in the game has gone." and then the join screen with the code;
  - a host sees "The game is over."
- **Record out of date:** the page forgets it and shows the start screen.

The invite link's code is still taken out of the address once used (add-multiplayer decision 32).
The saved record replaces the need for it.

### 12. Admin

- **Running games list:** `AdminPlayer` gains `awayUntil`, and the page shows "away, 45 s left".
- **Removing an away player:** deletes the held place and records "removed", so the secret stops
  working. The others see the player leave.
- **Stopping a game:** works with an away host.
- **Registry's check for games without a host:** a held host counts as present.

### 13. Settings

- **`shared/protocol.ts`:** `awayHoldSeconds`.
- **`src/config/multiplayer.ts`:**
  - `retrySeconds` and `saveSeconds`;
  - the `sessionStorage` keys;
  - the texts: lost connection, is back, reconnecting, rejoining, waiting for the host, place
    gone, opened in another tab, and the "Leave game" button.
- **`server/config.ts`:** nothing new. The hold time is shared, not the server's alone.

## Risks / Trade-offs

- [A closed tab now lingers for 60 seconds as "lost connection"] → The notice says so plainly.
  The "Leave game" button leaves at once. The admin can remove the player.
- [Another tab with the same secret takes a live place] → This only happens with a duplicated
  tab, and the old tab is told why. A secret never leaves the browser except to our server.
- [A host's saved round and its guests disagree] → By design the host's wins (decision 8). A
  guest's own key or escape that was not yet confirmed is undone. Guests never start a pull or
  keep a key without the host's word while the host is away, so this only touches requests still
  on their way when the host dropped.
- [Two players drop at once, the host among them] → Each place is held on its own clock. If the
  host comes back first, the guest is refreshed when they return. If the guest comes back first,
  they wait for the host (decision 7).
- [A round waits on an away player inside] → At most the hold time, 60 seconds. Then they leave
  and today's rules (key passed on, round won) take over.
- [Free daily limit] → The alarms and reconnect tries are a handful of requests per drop.
  Negligible beside position updates.
- [iPad Safari may drop `sessionStorage` when it fully kills a page] → Then the page shows the
  start screen, and a guest joins as new (asking the host), as today. Nothing worse than now.

## Migration Plan

1. Archive `add-multiplayer` first, so this change's spec deltas apply to its agreed specs.
2. Build and try everything locally with two and three tabs, as before.
3. Deploy with the Cloudflare workflow. The new protocol version makes pages open from before
   the deploy reload. Games running at the deploy end, as with any deploy of the server.
4. Rollback: switch back to the previous Cloudflare version (README, "Rolling back"). Nothing in
   the stored data needs undoing, as held places only live as long as their game.

## Open Questions

- The exact look of an away player's figure, whether it is unchanged or dimmed. It can be
  decided while building, as it changes no requirement.
