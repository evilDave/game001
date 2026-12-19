# Design

## Context

The history (add-multiplayer decision 10, `docs/design.md` row 35) keeps games, events
(accepted, refused, left, removed) and rounds in the registry's SQLite storage. Each game keeps
its host's browser identifier; events keep only a name and an address. The admin page fetches
the whole history and gathers it into per-host rows itself.

## Decisions

1. **Guests are recognised the way hosts are: by the browser's identifier.** Agreed with the
   owner on issue #2. A name merges two people called Sam; an address splits one person on home
   and phone networks. One browser keeps one identifier whether it hosts or visits, so someone
   who does both is one person. Two tabs of one browser are one person too, so trying this
   locally needs two browsers (or a private window).
2. **The identifier travels as a new socket parameter, `browser`, sent when joining.** The
   Worker hands it to the game with the other connection details, the game keeps it with the
   connection, and passes it with every event it records. Starting a game still sends it in
   `start`, as today. The protocol version stays the same: a page from before the change joins
   without it, and its events are kept with no identifier.
3. **Events gain a `browser` column.** The table already exists in deployed storage, so the
   history adds the column when it is missing (checked with `PRAGMA table_info`), rather than
   only in `CREATE TABLE`. An identifier longer than the longest real one is dropped, as for
   hosts.
4. **People are worked out on the admin page, not stored**, as host rows are today. A person's
   key is their browser identifier, or their name and address where there is none (games from
   before the change). For each game the host is a person who hosted it, and each guest
   accepted into it is a person who visited it.
   - **Games visited** counts the games a person was accepted into, once each, even if they
     left and came back.
   - **Rounds** counts rounds of games they hosted, and rounds that started while they were a
     guest in a game: after they were accepted and before they next left or were removed.
     (Within a running game names are unique, so a guest's leaving is matched by name.)
   - **Last played** is the latest time they started a game or were accepted into one.
   - **Name and address** are the latest they used, from either role.
5. **"Played with" counts games together, by person.** For a person, it lists the hosts whose
   games they visited and the guests who visited their games, each with the number of games,
   most first. A guest who is the host's own browser (two tabs, in local testing) is not listed
   as having played with themselves.

## Risks

- A browser's identifier is not secret and could be faked by someone writing their own client.
  It is only used to group rows on the admin page, so the worst case is a misleading row.
