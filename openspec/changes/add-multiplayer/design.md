# Design

## Context

See proposal.md for why. What shapes the approach:

- The game is a static site (Vite, TypeScript, Babylon.js) on GitHub Pages, which only serves
  files and cannot run a server.
- A round is already built from one random seed (`newRound` in `src/main.ts`): the map, the
  objects and which object is the key all come from it. A browser that is given the seed and the
  map settings builds the identical world.
- Two things are not reproducible from the seed today. The exit's wall is drawn from the round's
  random numbers at the moment the key is taken, after the creature has drawn a varying number of
  them. Cosmetic details (which wear texture an object gets, when the key glitches) use
  `Math.random`.
- The owner's provisos for hosting: free, simple, deployed from GitHub Actions by a manual
  trigger that deploys the latest `main`.
- Project rules: prefer vanilla TypeScript and what Babylon offers, confirm before adding any
  dependency, and keep every tunable value in `src/config/`.
- There is no automated test runner in the project. Checks are lint, typecheck, format and
  play-testing.

## Goals / Non-Goals

**Goals:**

- The server is as small as possible and knows nothing about maps or rules.
- The game's code does not care how messages travel, so the transport or the place where rules
  are decided can change later without rewriting the game.
- Single-player is untouched and needs no server.
- The owner can see and control everything from one page.

**Non-Goals:**

- Stopping cheating. Players are friends; a guest's browser is trusted for its own position.
- Reconnecting. A dropped guest asks to join again; a dropped host ends the game.
- Direct browser-to-browser connections, the creature in multiplayer, chat, accounts.
- Sharing cosmetic randomness. Wear textures and the timing of the key's glitch may differ
  between players.

## Decisions

### 1. Messages go through the server; the host's browser is the authority

Every browser keeps one WebSocket to the server. The server forwards messages within a game. The
host's browser decides the shared facts of the round and tells the others.

- **Why not direct connections (WebRTC) now:** about one pair of networks in ten cannot connect
  directly and needs a paid relay anyway; the admin could not see or stop anything once players
  were connected directly; and it is much more code. This game sends small messages and has no
  twitch combat, so the extra hop does not matter.
- **Why not rules on the server now:** it would put the map, objects and rules on the server,
  which is the opposite of keeping it small.

### 2. A transport interface, so both of those can change later

The game talks to a small interface (send to host, send to everyone, receive, connection state),
not to a WebSocket. Later moves this leaves open:

- **Direct connections:** a second implementation of the interface over WebRTC, with the same
  server introducing the players.
- **Rules on the server:** the host's rule-deciding code (decision 5) is written as one
  self-contained module with no rendering in it. Moving it to the server later means running that
  module there and making the server "the host". This is the path for games that outlive the
  host, for stopping cheats, and probably for a shared creature.

### 3. Who holds what

| Where          | Holds                                                                                                                                                                        |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Server         | Per game: code, host, players (name, address, joined), people waiting for an answer. Across games: the block list, the "new games" switch, the history, rate-limit counters. |
| Host's browser | Seed and map settings, each player's last position, who holds a key, the exit's wall, who has escaped, when the round started.                                               |
| Every browser  | Its own player, rendering, sounds and explored map. The world, rebuilt from the seed. The last known position of every other player.                                         |

### 4. Message flow

- **Handled by the server:** start a game, ask to join, the host's yes or no, leave, and the
  admin's stop and remove. The server attaches the sender's identity to everything it forwards,
  so a guest cannot pretend to be another player or the host.
- **Position updates:** each browser sends its position and facing about 10 times a second
  (configurable); the server fans each one out to the other players of the game directly, not
  via the host. Other players are drawn slightly in the past and eased between updates.
- **Requests to the host:** "I looked closer at the key's object", "I walked into the crack".
  The host decides and broadcasts the result (who got the key, where the exit is, who escaped,
  the ending) as a list of events that every browser applies in order. Only the key's object has
  an effect others share (the seed fixes which one it is), so the request names no object; the
  others only show their message to the player looking. Only the host gives out keys, so a guest
  holding one is sure to be let out: their pull into the light starts at once, and the host is
  told.
- **Round results:** the host tells the server when each round starts (the first, and each "play
  again"), and when a round ends sends its result (won and the time, or who was abandoned and the
  score) for the history (decision 10). A round with no result when the game ends is recorded as
  not finished: the server cannot tell when a round starts by itself, as round messages pass
  through it unread (the owner's choice, 17 December 2026).
- **Welcome snapshot:** when a guest is accepted, the host sends the seed, map settings, where to
  stand, who is in the game, who holds a key, the exit if open, who has escaped, and the round's
  start time, and how the round ended if it has: a player accepted after a round has ended waits
  on the end screen and enters the next round with everyone (the owner's choice, 16 December
  2026). Playing again sends every guest a fresh welcome, each with a spot of their own beside
  the host.
- Messages are JSON with a protocol version. A browser running an old cached copy of the game is
  told to reload instead of misbehaving. The message types live in one file used by both the game
  and the server.

### 5. Changes to how a round is built and decided

- A multiplayer round takes its seed and map settings from the host instead of making its own.
- The exit's wall is chosen by the host and sent as an index into the map's list of wall faces,
  instead of being drawn from the round's random numbers (which would differ between browsers).
- The creature is not started in a multiplayer round, so it draws no random numbers.
- The key and exit rules move behind a small "round rules" interface with two implementations:
  the existing single-player rules, and the multiplayer rules that ask the host. This keeps
  `src/escapeRound.ts` from filling with "if multiplayer" branches.
- **Copying a key:** the host checks each position update; when a holder and a non-holder still
  inside are within the touch distance and have a clear line between them, the non-holder gets a
  key.
- **Endings** are worked out by the host whenever someone escapes or leaves: everyone out is a
  win; nobody inside holding a key while someone is inside is the abandonment ending; if that
  happened because the last holder disconnected, a key passes to a random player still inside.

### 6. The multiplayer map

A second generation preset beside `GENERATION_CONFIG`, starting at 40 by 40 cells (about half the
area of the standard 56 by 56), 20 rooms, 2 open areas, 7 dead ends and 3 dark patches, to be
tuned in play-testing. The generator already takes its settings as an argument, so it needs no
change.

### 7. Other players' figures

Built in code from a few simple shapes (decision 7 in docs/design.md), with the name drawn on a
small sign that always faces the viewer (mirrored when seen from behind, as the owner asked on
15 December 2026), using Babylon's core dynamic texture (no extra Babylon package). Names on the
chest and back are left for later.

Players cannot walk through each other (changed by the owner on 15 December 2026; the first plan
let them, for fear of a friend standing still trapping someone in a corridor). Each figure has an
invisible box, the torso's size from the floor to the shoulders, that the player's movement
collides with like a wall. Every opening in the maze is at least one cell (2 m) wide, and a
player and a hitbox together are about 1 m across, so nobody can be trapped. Each browser stops
only its own player, against where it draws the others; a player already inside a hitbox (on
joining, or both stepping into the same place at once) can walk out of it. The one who walks
into the other notices the bump and tells the other through the host, so both hear the grunt.
The touch distance for copying a key (decision 5) must be larger than the gap a hitbox leaves,
or two players could never get close enough.

### 8. Invite codes

Five words from the EFF short word list number 1 (1,296 words of at most five letters), chosen by
the server with a cryptographic random source: about 3.7 thousand million million combinations.
With the limit on wrong guesses per address and the host's approval, that is far more than
enough. The list lives on the server only; the game sends whatever was typed. The link is the
game's address with `?join=` and the words joined by hyphens. The list is Creative Commons
Attribution, so the README carries its credit line. Source:
<https://www.eff.org/deeplinks/2016/07/new-wordlists-random-passphrases> (the file
`eff_short_wordlist_1.txt`; each line is four dice digits, a tab, then the word). Checked against
the source on 15 December 2026: 1,296 words, under EFF's site licence, Creative Commons
Attribution 4.0 International. One word, "yo-yo", is left out because hyphens separate a code's
words (the list also has "yoyo"), leaving 1,295 words: still about 3.6 thousand million million
codes.

### 9. Hosting: Cloudflare Workers with Durable Objects

Confirmed by the owner on 15 December 2026, at least for this version.

One small object per running game holds its players and forwards their messages; one more holds
the list of games, the block list, the switch, the history and the rate-limit counters, in its
built-in SQLite storage. The same deployment serves the game's files, so the game, the server and
the admin page share one address and need no cross-site setup.

Why it fits the provisos: free with no card; never sleeps; deploys from GitHub Actions with one
step; storage for the history is included; the server is TypeScript like the game.

Free limits, as documented in December 2026: 100,000 requests a day with 20 incoming messages
counting as one request, and 13,000 GB-seconds of running time a day. At 10 position updates a
second that is roughly 55 player-hours or 28 game-hours a day. Past the limit, requests fail
until midnight UTC; nothing is charged.

Alternatives considered:

| Option                     | Why not                                                                                                                                                 |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GitHub Pages               | Serves files only; cannot run a server.                                                                                                                 |
| Vercel (Hobby)             | WebSockets are in beta and a connection is cut after 300 seconds on the free plan; functions share no memory, so a game would need a second service.    |
| Render (free)              | Sleeps after 15 minutes idle and takes about a minute to wake; no lasting storage for the log on the free plan.                                         |
| Fly.io                     | Needs a card and has no spending cap.                                                                                                                   |
| Deno Deploy (free)         | Reports of short limits on long-lived connections; sources disagree on the free limits; a game's players are not guaranteed to reach the same instance. |
| Koyeb, Railway             | Free terms unclear or trial credit only; sources disagree on whether a card is needed.                                                                  |
| Firebase Realtime Database | Capped at 100 connections on the free plan; the admin features (addresses, blocking) would need paid server functions.                                  |
| Public WebRTC signalling   | No monitoring, stopping or blocking at all.                                                                                                             |

The cost of this choice: Durable Objects are Cloudflare's own API, so moving host later means
rewriting the server's outer layer. Keeping the game logic out of the server (decisions 1 to 3)
keeps that layer small.

### 10. Addresses, blocking and the history

The server reads each player's address from the header Cloudflare adds to a request. Blocking is
by address, checked when a browser connects. The block list is kept until changed. Blocking
removes every player connected from the address, guests before a host (so a guest is told they
were removed, not that the host left), and refuses anyone from it still waiting for a host's
answer as blocked. The admin page blocks from a Block button beside any player or waiting
player, and lists the blocked addresses with an Unblock button each.

The "new games" switch is kept in the registry's storage, so it survives restarts, and is on until
the admin switches it off. While it is off, starting a game is refused; running games carry on,
and can still take new players.

The history is three small tables in the registry object's storage: games (start, end, host's
name, address and browser identifier, peak players), events (accepted, refused, left, removed,
with name, address and time) and rounds (result, time, who escaped, who was abandoned). The admin page's per-host rows are worked out from these when asked for, not stored: the page
fetches the history (every 30 seconds while open, configurable) and gathers it by host itself.
"Players hosted" counts the guests let in to a host's games; a host's row shows the name they
used last, and any others they have used.

- **Recognising a host:** each browser makes a random identifier the first time it uses
  multiplayer and keeps it in the browser. Grouping by name alone would merge two people called
  Sam and split one person who changes their name; grouping by address would split a host who
  moves between home and phone networks. The identifier is only used for this grouping and is
  erased with the history.
- **Round results come from the host's browser**, since the server knows nothing about the rules:
  when a round ends the host sends its result for the history. A dishonest host could report a
  false result; that only spoils their own row.
- **Seven days:** a daily clean-up erases games that ended more than seven days ago
  (configurable), with their events and rounds. Before erasing, nothing more is needed for the
  long-term counts: those are kept as one row per day (games, rounds, players joined), added to
  as things happen, and hold no names, addresses or identifiers. Days are counted in UTC (configurable), the day
  of the host's free limit; "players joined" counts guests let in. The clean-up is an alarm on the
  registry object; it also closes off games that ended without saying so, and forgets wrong tries
  and lockouts that have run out, as they hold addresses. If the interval is shortened, a
  clean-up already set further off is brought forward when the registry next starts.

### 11. The admin page

A plain page at `/admin`, part of the same deployment, written in vanilla TypeScript. It asks for
the password, keeps it for the browser session only, and sends it with every request (as an
`Authorization: Bearer` header). The password is a secret set on the host, never in the
repository; for local development it goes in `.dev.vars`, which git ignores. The page polls for the
list of games every few seconds.

The server compares passwords in constant time. A request without the right password gets an
empty refusal that reveals nothing. Wrong passwords count per address; past the limit
(`server/config.ts`) the address is locked out, and even the right password is refused until the
lockout ends. The right password clears the address's count, so the owner's occasional typo does
not add up to a lockout.

Stopping a game and removing a player each take a second click on the same button within a few
seconds (configurable), rather than a browser dialog. A removed guest is told they were removed
and the others see them leave. A removed host is told they were removed; the guests see the same
"host left" screen as when a host disconnects, since from their side the host has gone.

### 12. Local development and deployment

- **Local:** the host's tool runs the server on the developer's machine; the Vite dev server
  forwards server requests to it, so `npm start` still gives one address to open. Two browser
  windows on one machine are enough to try a game.
- **Deploy:** a GitHub Actions workflow started by hand ("Run workflow") runs the usual checks,
  builds, and deploys the latest `main`. It needs two repository secrets (the host's deploy token
  and account id).
- **Secrets, agreed with the owner on 17 December 2026:**
  - The repository secrets are `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`, the names
    Cloudflare's own tools read from the environment. That is also why `wrangler.jsonc` has no
    `account_id`.
  - The token is made from Cloudflare's "Edit Cloudflare Workers" template, as its GitHub
    Actions guide documents, limited to the one account. It grants more than the game needs (KV,
    R2, routes); the owner chose the documented setup over a trimmed one that might miss a
    permission.
  - The admin password is a third repository secret, `ADMIN_PASSWORD`, which the workflow sends
    to Cloudflare with every deploy as a Worker secret (`wrangler deploy --secrets-file`, through
    a JSON file in the runner's temporary folder, readable only by the runner and deleted
    straight after). The workflow stops before building if the secret is missing, so no deploy
    goes out without it. Changed by the owner on 18 December 2026, before the password was ever
    set; it had been a Worker secret set by hand with `npx wrangler secret put`. Why: it keeps
    no broad Cloudflare login on the owner's machine (`wrangler login`); every version carries
    the password, so a recreated Worker or a rollback still has it; and it is no less safe,
    since anyone who can change the workflow can already use the deploy token to put up a
    Worker without the password check. The cost: changing the password takes a workflow run.
    GitHub never shows a secret back, so the owner keeps the password elsewhere too.
- **New dev dependencies, confirmed by the owner:** `wrangler` (Cloudflare's deploy and local
  tool) and `@cloudflare/workers-types` (type definitions). No new runtime library.

### 13. Settings

All multiplayer values live in `src/config/multiplayer.ts` (name length, player limit, update
rate, smoothing, touch distance, figure sizes and colours, notice timings, texts) and in a
matching config file for the server (limits, rate limits, retention days, code length). The
multiplayer map preset sits beside the standard one in `src/config/generation.ts`. The few rules
the game and the server must agree on (the longest name, the words in a code) sit once, in
`shared/protocol.ts`, so the two cannot drift apart.

### 14. Where the code goes

A starting layout, so work on different parts fits together. It may change as building shows
what works; if it does, update this section in the same commit.

| Path                        | What                                                                                                                                                                                                                                                                                                  |
| --------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `shared/`                   | Code used by both the game and the server: the message types, protocol version and shared rules, and the admin page's requests and answers (`shared/admin.ts`). No browser or Cloudflare APIs. The round's own messages, which the server only forwards, are typed by the game in `src/multiplayer/`. |
| `server/`                   | The Cloudflare Worker: entry point, per-game object, registry object (history, blocks, switch, limits), admin API.                                                                                                                                                                                    |
| `server/config.ts`          | The server's settings (decision 13).                                                                                                                                                                                                                                                                  |
| `server/words.ts`           | The EFF short word list, as data.                                                                                                                                                                                                                                                                     |
| `wrangler.jsonc`            | Cloudflare's settings for the Worker, its objects, and serving `dist/` as the game's files.                                                                                                                                                                                                           |
| `src/net/`                  | The game's side of the connection: the transport interface and its WebSocket implementation (decision 2).                                                                                                                                                                                             |
| `src/multiplayer/`          | Multiplayer game code: session (start, join, notices), other players' figures, round rules (decision 5; the round-rules interface itself and single-player's rules are in `src/roundRules.ts`).                                                                                                       |
| `src/config/multiplayer.ts` | The game's multiplayer settings and texts (decision 13).                                                                                                                                                                                                                                              |
| `admin.html`, `src/admin/`  | The admin page, built by Vite as a second page beside `index.html` and served at `/admin`.                                                                                                                                                                                                            |

The host's rule-deciding module in `src/multiplayer/` has no rendering in it, so it can move to
the server later (decision 2).

## Risks / Trade-offs

- **A dropped host ends the game for everyone** → accepted for the first version; decision 2
  leaves the way open to fix it by moving the rules to the server.
- **The free daily limit can be hit**, and then multiplayer stops until midnight UTC → the update
  rate and a cap on running games are configurable; the admin page shows the day's usage count;
  the paid plan is 5 dollars a month if it ever matters.
- **A cheating guest can read the seed** and know which object is the key, or report a false
  position → accepted; the host's approval is the control.
- **Blocking by address is easy to get round**, and can catch several people behind one shared
  address → accepted as enough for now.
- **Names and addresses are personal data** → the history is erased after seven days, the
  long-term counts hold none of it, the admin page is password-protected, and nothing is shown to
  other players except names.
- **Rude names** → the host sees the name before accepting; the admin can remove and block.
- **No automated tests** → every task states a manual check; the host's rule-deciding module is
  written without rendering so tests can be added if a test runner is chosen later.
- **Cloudflare lock-in** → see decision 9.

## Migration Plan

1. Build and try everything locally first.
2. Add the Cloudflare deployment as a new, manually triggered workflow. The existing GitHub Pages
   deployment keeps running untouched, serving single-player (multiplayer there reports "not
   available").
3. Once multiplayer has been play-tested on Cloudflare, decide whether to retire the GitHub Pages
   site or leave it.

Rollback: Cloudflare keeps earlier versions and can switch back to one; the GitHub Pages site is
unaffected throughout.

## Open Questions

- While planning, the owner said they had further multiplayer questions of their own, not yet
  raised. Ask whether they still want to before building far.

- What happens to the GitHub Pages site once the Cloudflare one is proven: retire it, or keep it
  as a single-player copy?
- Should the host be able to remove a player themselves, not only the admin?
- A custom web address instead of the free `workers.dev` one?
