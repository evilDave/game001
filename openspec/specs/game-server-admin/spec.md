# game-server-admin Specification

## Purpose

Gives the game's owner a private page to watch and control the game server: what games are
running, who is in them, who to remove or block, and how much the game is being played.

## Requirements

### Requirement: Admin access is protected

The admin page and every admin action SHALL require being signed in as admin, which takes the
admin password. The password SHALL be held only as a secret: on the server, in the deploy's
encrypted secrets and in git-ignored files on the owner's machine, never in the repository's files
or in the game's files. Wrong passwords SHALL be rate-limited per network address.

#### Scenario: No password

- **WHEN** someone opens the admin page or calls an admin action without being signed in
- **THEN** they see no games, names, addresses or log entries, and the action does nothing

#### Scenario: Password guessing

- **WHEN** one address sends more wrong passwords than the limit allows within the set time
- **THEN** further tries from that address are refused for a while, even the right password

#### Scenario: Locked out locally

- **WHEN** the local game server is restarted after an address was locked out
- **THEN** the lockout is gone and the right password signs in

### Requirement: See running games

The admin page SHALL list every running game with its invite code, when it started, and each
player's name, network address, role (host or guest) and time of joining. It SHALL also show
players waiting for a host's answer. A player who is away SHALL be marked as away, with how long
their place is still held. A game whose host is away is still running.

#### Scenario: Two games running

- **WHEN** the admin opens the page while two games are running
- **THEN** both games are listed with their players' names and addresses

#### Scenario: List refreshes

- **WHEN** a player joins a game while the admin page is open
- **THEN** the player appears in the list within a few seconds, or when the admin refreshes

#### Scenario: Player away

- **WHEN** a guest reloads the page while the admin page is open
- **THEN** the guest is marked as away until they are back, then shown as before

### Requirement: Stop a game

The admin SHALL be able to stop any running game. Every player in it is told the game was
stopped, and its code stops working.

#### Scenario: Admin stops a game

- **WHEN** the admin stops a game
- **THEN** all its players see a screen saying the game was stopped
- **AND** the game no longer appears in the list

### Requirement: Remove a player

The admin SHALL be able to remove one player from a game. A removed guest leaves as if they had
disconnected, and is told they were removed. Removing the host ends the game. Removing a player who
is away SHALL end their held place at once, so they cannot come back without asking again.

#### Scenario: Admin removes a guest

- **WHEN** the admin removes a guest
- **THEN** that guest sees that they were removed from the game
- **AND** the others carry on and see that the guest left

#### Scenario: Admin removes an away guest

- **WHEN** the admin removes a guest who is away, and the guest's page then comes back
- **THEN** the guest is told their place in the game has gone

### Requirement: Block an address

The admin SHALL be able to block a network address, and to unblock it. A blocked address cannot
start a game or ask to join one, and any player connected from it is removed. The block list
SHALL be kept until the admin changes it.

#### Scenario: Blocked player tries again

- **WHEN** someone at a blocked address tries to start or join a game
- **THEN** they are refused with a message that they cannot play from this connection
- **AND** no host is asked about them

#### Scenario: Unblock

- **WHEN** the admin unblocks an address
- **THEN** players at that address can start and join games again

### Requirement: Stop new games

The admin SHALL be able to switch off the starting of new games, and switch it back on. Games
already running are not affected.

#### Scenario: Switched off

- **WHEN** the admin switches new games off
- **THEN** running games carry on, and anyone trying to start one is told new games are not being
  started right now

### Requirement: Game history

The server SHALL keep a history of every game started: when, the host's name and address, how
long it lasted, the most players it had, each player who was accepted, refused, left or was
removed, and how each round ended (won, abandoned, caught by the creature or not finished, with
its time, score and the names left behind or caught). The host's browser SHALL tell the server
when each round starts, so that a round still going is recorded as not finished.

#### Scenario: A finished game

- **WHEN** a host starts a game, two guests join, one leaves, and the round ends with everyone
  out
- **THEN** the game's history shows its start time and length, the three players, the times the
  guests joined and the one left, and that the round was won, with its time

#### Scenario: A game with several rounds

- **WHEN** a host plays two rounds in one game, the first won and the second ending with a player
  abandoned
- **THEN** the game's history lists both rounds with their own results

#### Scenario: Won with someone caught

- **WHEN** a round is won with Sam caught on the last level
- **THEN** the game's history shows the round as won, with its time, and that the creature caught
  Sam

#### Scenario: Lost to the creature

- **WHEN** the creature catches everyone in a round
- **THEN** the game's history shows the round as caught by the creature, with its time

#### Scenario: A round cut short

- **WHEN** the host leaves, is removed, or the admin stops the game while a round is being played
- **THEN** the game's history lists that round as not finished

### Requirement: History is kept for seven days

A game's history, with its names and addresses, SHALL be erased seven days after the game ended
(configurable). Network addresses SHALL otherwise be shown only for players in running games.
Addresses on the block list SHALL be kept until unblocked.

#### Scenario: Old game

- **WHEN** a game ended more than seven days ago
- **THEN** it no longer appears in the history, and its host's counts no longer include it

#### Scenario: Blocked address stays

- **WHEN** an address has been on the block list for longer than seven days
- **THEN** it is still on the block list and still blocked

### Requirement: Long-term counts hold no personal details

The server SHALL keep, without limit of time, a count per day of games started, rounds played and
players who joined, holding no names, addresses or identifiers. The admin page SHALL show these
counts.

#### Scenario: Looking back a month

- **WHEN** the admin looks at a day a month ago on which four games were started
- **THEN** the page shows 4 games for that day, and no names or addresses from it

### Requirement: History recognises players by their browser

Each browser SHALL keep a random identifier of its own, and send it when it starts or joins a
game. The history SHALL keep it with the game for a host, and with each event for a guest. A
page that sends none SHALL still play, with its history kept without an identifier.

#### Scenario: A guest joins

- **WHEN** a guest is accepted into a game
- **THEN** the history keeps their browser's identifier with the event, alongside their name and
  address

#### Scenario: An older page joins

- **WHEN** a page from before this change joins a game, sending no identifier
- **THEN** it joins as usual, and the history keeps its events with no identifier

### Requirement: History is grouped by person

The admin page SHALL show the history one row per person who hosted or visited a game, with
their name, address, games hosted, games visited, rounds played and when they last played,
sortable by any of these. A person SHALL be recognised by their browser's identifier, or by name
and address where there is none, so a person who changes their name, or both hosts and visits,
stays one row. Opening a row SHALL list the games they hosted, with each game's players, comings
and goings, and results.

#### Scenario: One host, several games

- **WHEN** the same host has started three games in the last week
- **THEN** the admin page shows one row for them with a games hosted count of 3
- **AND** opening the row lists the three games with their players and results

#### Scenario: Someone who hosts and visits

- **WHEN** a person has hosted one game and, from the same browser, joined another host's game
- **THEN** the admin page shows one row for them, with 1 game hosted and 1 visited

#### Scenario: Sort by games visited

- **WHEN** the admin sorts the people by games visited
- **THEN** the person who visited the most games is first

#### Scenario: Two people with the same name

- **WHEN** two different people, each calling themselves "Sam", play from their own browsers
- **THEN** the admin page shows two rows, told apart by their addresses

### Requirement: History shows who played with whom

Opening a person's row SHALL list who they played with: the hosts whose games they visited and
the guests who visited their games, each with the number of games together, most first.

#### Scenario: A guest who visits two hosts

- **WHEN** a guest has joined two games of one host and one game of another
- **THEN** their row shows a games visited count of 3
- **AND** opening it shows that they played 2 games with the first host and 1 with the other

#### Scenario: A host's guests

- **WHEN** opening the row of the first host
- **THEN** it shows that the guest played 2 games with them

### Requirement: No default password

A server with no admin password SHALL refuse every sign-in, saying admin is not set up, and SHALL
never fall back to a default password.

#### Scenario: Server without a password

- **WHEN** someone signs in to a copy whose server has no admin password
- **THEN** they are told admin is not set up, and the try does not count towards a lockout

### Requirement: The local password is admin

A checkout run with `npm start` SHALL take the admin password `admin`, with no file to make
first.

#### Scenario: Local password

- **WHEN** someone opens the admin page of a checkout run with `npm start`
- **THEN** the password `admin` signs in, with no file to make first

### Requirement: Sign-in lasts until Sign out

A sign-in SHALL last across tabs, reloads and browser restarts until the admin signs out, or
until it has gone unused for 30 days. The browser SHALL NOT keep the password: it keeps only a
session the server can end. Signing out SHALL end the session on the server, so that it no longer
works even if copied.

#### Scenario: Browser restarted

- **WHEN** the admin signs in, closes the browser, and opens the admin page again the next day
- **THEN** they are still signed in

#### Scenario: Unused for too long

- **WHEN** a sign-in has not been used for 30 days
- **THEN** the admin page asks for the password again

#### Scenario: Sign out

- **WHEN** the admin presses Sign out
- **THEN** the admin page asks for the password, and the game shows no Dev or Admin buttons

### Requirement: Local checkouts keep separate sign-ins

Several checkouts run with `npm start` at once SHALL each keep their own sign-in: signing in or
out of one SHALL NOT sign in or out of another.

#### Scenario: Two checkouts

- **WHEN** the admin signs in to one checkout's admin page, then to another's in the same browser
- **THEN** both stay signed in

### Requirement: The GitHub Pages copy has its own sign-in

The GitHub Pages copy has no game server. It SHALL have its own admin password, checked in the
browser against a salted hash kept in its build, never the password itself. Signed in there, the
admin page SHALL say so and offer Sign out and the way back to the game. Changing that password
SHALL sign out every browser signed in there.

#### Scenario: Signing in on Pages

- **WHEN** the owner signs in on the Pages copy's admin page with its password
- **THEN** the page says they are signed in, and the game shows the Dev and Admin buttons

#### Scenario: Wrong password on Pages

- **WHEN** someone gives a wrong password on the Pages copy's admin page
- **THEN** they are told the password is wrong, and are not signed in

#### Scenario: New Pages password

- **WHEN** the Pages copy is built again with a new password
- **THEN** browsers signed in with the old one are signed out

### Requirement: Passwords are loaded from files the owner keeps

Each deployed copy's password SHALL be kept in its own git-ignored file on the owner's machine,
and one command SHALL load each file that has a password into the matching deploy secret, creating
any missing file for the owner to fill in, and never printing a password. The Cloudflare deploy
SHALL stop, deploying nothing, when its password secret is missing.

#### Scenario: First run

- **WHEN** the owner runs the command and the files do not exist
- **THEN** they are created, empty, and the owner is told to fill them in

#### Scenario: Loading the passwords

- **WHEN** the owner fills in a file and runs the command again
- **THEN** that copy's secret is set, and no password appears in the output

#### Scenario: Cloudflare deploy without its secret

- **WHEN** the Cloudflare deploy runs with no admin password secret
- **THEN** it stops with an error and the live copy is left as it was
