# Spec Delta

## MODIFIED Requirements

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

## ADDED Requirements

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
