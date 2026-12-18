# Tasks

Each group ends in something that can be tried. Until group 8, everything runs on the developer's
machine with two browser windows. Where code goes is in design.md decision 14.

**Order.** Groups 1 and 2 come first; everything else builds on them. After that the work splits
into three strands that touch different files (worked one at a time for now: one agent on `main`,
see CLAUDE.md):

- **Server:** group 3, then group 7 (7.6 also needs the round results from 6.6).
- **Game, needing the server:** group 4, then 5.2, 5.3, 5.5 and 5.6, then 6.3 to 6.7.
- **Game, needing no network at all:** 5.1, 5.4, 5.7, 6.1 and 6.2 can be done at any point, even
  before group 1.

Group 8 needs the owner (8.1) and is worth doing once a game can be played locally. Group 9 is
last.

## 1. Hosting and tools

- [x] 1.1 Confirm Cloudflare as the host with the owner, and confirm adding `wrangler` and
      `@cloudflare/workers-types` as dev dependencies; record the outcome in design.md decision 9
- [x] 1.2 Add the confirmed dev dependencies; verify `npm install` and `npm audit` are clean
- [x] 1.3 Create the server's folder with its own TypeScript settings and a server that answers a
      health check; verify the local tool serves it and `npm run typecheck` and `npm run lint`
      cover the server's code
- [x] 1.4 Make `npm start` run the game and the local server together, with the Vite dev server
      forwarding server requests; verify the game's page can reach the health check
- [x] 1.5 Describe local multiplayer development in README.md; verify the steps work as written
      from a fresh terminal

## 2. Messages and connection

- [x] 2.1 Define the message types and protocol version in one file used by the game and the
      server; verify both type-check against it
- [x] 2.2 Add the multiplayer settings file `src/config/multiplayer.ts` and the server's config
      file, with units noted; verify no multiplayer number is written anywhere else
- [x] 2.3 Write the game's transport interface and its WebSocket implementation (connect, send,
      receive, connection lost, version mismatch); verify from the browser console that two
      windows exchange a test message through the local server

## 3. Games on the server

- [x] 3.1 Add the EFF short word list as server data, checking its word count and licence against
      the source, with the credit line in README.md; verify generated codes are five listed words
- [x] 3.2 Implement starting a game: code generation, the game's own object, registering it in
      the list of running games; verify a second start gets a different code
- [x] 3.3 Implement asking to join, the waiting list, the host's yes or no, the player limit and
      the unique-name rule; verify each refusal reason reaches the asking browser
- [x] 3.4 Implement forwarding: position updates to the other players, requests to the host,
      host messages to one or all, each stamped with the sender's identity; verify a guest cannot
      send as the host
- [x] 3.5 Implement leaving: a guest's departure is announced, the host's departure ends the game
      and frees its code; verify both by closing windows
- [x] 3.6 Implement the limits: wrong-code tries and game starts per address, message size,
      malformed messages; verify each limit triggers with a script or the console

## 4. Starting and joining in the game

- [x] 4.1 Add the name field and the start-multiplayer and join controls to the start screen,
      with texts in config and the name remembered in the browser; verify single-player still
      starts as before and an empty name is refused
- [x] 4.2 Implement the host's start: create the game, enter a round, show the code and the
      copy-link button on the pause screen; verify the copied link opens the join screen with the
      code filled in
- [x] 4.3 Implement the guest's join: send the request, show the waiting screen, handle accepted,
      refused, full, name taken, not found and cancelled; verify each message appears
- [x] 4.4 Implement the host's join notice with yes and no keys and touch buttons, queued one at a
      time, without releasing the mouse; verify by accepting one player and refusing another
      while walking
- [x] 4.5 Show "multiplayer is not available" when the server cannot be reached, and the "host
      left", "game stopped" and "removed" screens; verify with the local server stopped and by
      closing the host's window
- [x] 4.6 Record the session decisions in docs/design.md; verify they match
      specs/multiplayer-session/spec.md

## 5. A shared world

- [x] 5.1 Add the multiplayer map preset and let a round be started from a given seed and map
      settings; verify the same seed gives the same map and objects in two windows
- [x] 5.2 Send the welcome snapshot and build the guest's world from it, placing the guest on
      open floor beside the host; verify a guest joining mid-round stands next to the host
- [x] 5.3 Send position updates at the configured rate and keep each other player's last position
      on every browser; verify with the dev lights or console that updates arrive
- [x] 5.4 Build the generated figure with the name sign and draw other players eased between
      updates; verify a friend walking past moves smoothly and their name reads from across a room
- [x] 5.5 Show other players as dots on the small and large maps, only on cells already seen;
      verify a friend in unexplored space shows no dot
- [x] 5.6 Make Esc, the pause button and switching away stop only the player's own control in
      multiplayer, with one clock from the round's start; verify the other window keeps playing
- [x] 5.7 Leave the creature out of multiplayer rounds entirely; verify it is not seen, heard or
      on the map
- [x] 5.8 Record the shared-world decisions in docs/design.md; verify they match the first six
      requirements of specs/multiplayer-round/spec.md
- [x] 5.9 Stop players passing through each other with a torso hitbox, and play a short, low
      grunt for both when one walks into the other; verify neither can walk through the other,
      both hear the grunt, and a player joining on the host's spot can walk out
- [x] 5.10 Mirror the name sign when seen from behind the player; verify it reads backwards from
      behind and normally from the front and sides

## 6. Key, exit and endings

- [x] 6.1 Put the key and exit rules behind a round-rules interface with the existing
      single-player behaviour as one implementation; verify a single-player round plays exactly
      as before (find the key, see the crack, escape, and get caught)
- [x] 6.2 Write the host's rule-deciding module with no rendering in it: key found, key copied by
      touch, escapes, endings, and passing a key on when the last holder disconnects; verify each
      rule by driving it from the console or a small script
- [x] 6.3 Implement finding the key in multiplayer: the request to the host, one winner, the
      object vanishing and the crack appearing for all, the notice of who found it; verify two
      near-simultaneous clicks give one key
- [x] 6.4 Implement copying a key by touch with its sound, icon and notice; verify it passes when
      bumping and not across a room or through a wall
- [x] 6.5 Implement leaving through the crack: holders are pulled in and wait on the who-is-out
      screen, non-holders get the "you need a key" notice; a player joining after the host has
      escaped appears beside where the host last stood; verify all three
- [x] 6.6 Implement the endings: everyone escaped with the time, and the abandonment ending with
      names and score for those out and its own text for those left; verify both with three
      windows
- [x] 6.7 Implement playing again for everyone still in the game, started by the host; verify all
      windows enter a new map under the same code
- [x] 6.8 Record the key, exit and ending decisions in docs/design.md; verify they match the rest
      of specs/multiplayer-round/spec.md

## 7. Admin

- [x] 7.1 Add the admin password as a server secret (a local value for development) and protect
      every admin request, with a limit on wrong tries; verify requests without it return nothing
- [x] 7.2 Build the admin page: password prompt, the list of running games with players, names,
      addresses, roles and waiting players, refreshed every few seconds; verify against two
      local games
- [x] 7.3 Implement stopping a game and removing a player; verify the players see the right
      screens and the list updates
- [x] 7.4 Implement blocking and unblocking an address, refusing blocked addresses at connection
      and removing connected players; verify a blocked window cannot start or join
- [x] 7.5 Implement the "new games" switch; verify running games carry on and new starts are
      refused with the message
- [x] 7.6 Record the history on the server: games, players accepted, refused, left and removed,
      and each round's result as reported by the host, with the host's browser identifier; verify
      a two-round local game produces the expected rows
- [x] 7.7 Show the history on the admin page grouped by host, with the counts, sorting, and a
      host's games, comings and goings and results on opening a row; verify with two hosts and
      several games
- [x] 7.8 Keep the per-day counts with no personal details, and add the daily clean-up that
      erases history older than seven days but keeps the block list and the counts; verify by
      setting the retention to a few seconds locally
- [x] 7.9 Describe the admin page and its controls in README.md, and record the admin and privacy
      decisions in docs/design.md; verify they match specs/game-server-admin/spec.md

## 8. Deployment

- [x] 8.1 With the owner: create the Cloudflare account, the deploy token and the admin password,
      and store the token and account id as GitHub repository secrets; verify the secrets exist
- [x] 8.2 Add the manually triggered GitHub Actions workflow that runs the checks, builds and
      deploys the latest `main`, leaving the GitHub Pages workflow untouched; verify a manual run
      succeeds and the game loads at the Cloudflare address. The owner adds the admin password as
      the `ADMIN_PASSWORD` repository secret, which the workflow sends with each deploy (design.md
      decision 12); verify a run without it stops before deploying, and after a run with it
      `npx wrangler secret list` shows it and the admin page accepts it (done 18 December 2026;
      the stop without the secret was checked by reading the workflow, not by a run, as the owner
      chose)
- [x] 8.3 Describe deploying and rolling back in README.md; verify the described steps match the
      workflow

## 9. Whole-game check

- [x] 9.1 Play a full game on the deployed site with at least three people on different networks,
      one on a phone: start, invite by link and by typed code, refuse one request, find and copy
      the key, both endings, play again; verify against every scenario in the three specs and
      note anything that differs (done 18 December 2026 with two players, the guest on an iPad,
      as the owner chose: passing the key, both getting out and the abandon ending worked. "Play
      again" froze the iPad's screen white; fixed in 39b541e and deployed. Not covered: a third
      player, refusing a request, inviting by both link and typed code)
- [x] 9.2 Check the admin page against the live game: see it, remove a player, block and unblock,
      stop the game; verify the log shows it afterwards
- [x] 9.3 Run `npm run lint`, `npm run typecheck`, `npm run format:check` and
      `npx openspec validate add-multiplayer --strict`; verify all pass

## Workflow follow-up

- Decide what happens to the GitHub Pages site once the Cloudflare one is proven.
- Archive the change once play-testing is done and the owner is happy.
