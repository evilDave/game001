# Tasks

Try each group on the local dev server (`npm start`), with the game in two different browsers
(or one normal and one private window), since two tabs of one browser are one person, and the
admin page at `<address>/admin`.

## 1. Guests send their browser's identifier

- [x] 1.1 Add the `browser` socket parameter to `shared/protocol.ts`, send `browserId()` with it
      when joining (`src/net/`, `src/multiplayer/lobby.ts`), and update the comment in
      `src/multiplayer/identity.ts`. Verify `npm run typecheck` passes.
- [x] 1.2 Pass it from the Worker to the game (`server/index.ts`, `CONNECT_PARAMS`), keep it on
      the connection in `server/game.ts`, and send it with every event the game records. Verify
      `npm run typecheck` passes.

## 2. The history keeps it

- [x] 2.1 Add a `browser` column to `history_events`, added to an existing table where it is
      missing, keep it in `History.event` (dropping one that is too long, as for hosts), and
      return it as `browserId` on `AdminHistoryEvent` in `shared/admin.ts`. Verify with a local
      game that a join is kept with the guest's identifier, and that a server whose storage was
      made before the change starts and keeps working.

## 3. The admin page shows people

- [x] 3.1 Rework `src/admin/history.ts` into one row per person (design.md decision 4), with the
      columns name, address, hosted, visited, rounds and last played, sortable, and the texts in
      `src/config/admin.ts`. Verify on the admin page after a host and a guest play a game: two
      rows, the host with 1 hosted, the guest with 1 visited.
- [x] 3.2 Show "played with" in an opened row (design.md decision 5), above the games they
      hosted. Verify: the guest's row shows the host with 1 game, and the host's row shows the
      guest with 1 game.

## 4. Docs

- [x] 4.1 Update row 35 of `docs/design.md` and the README's description of the admin page.
      Verify `npm run lint`, `npm run typecheck` and `npm run format:check` pass.
