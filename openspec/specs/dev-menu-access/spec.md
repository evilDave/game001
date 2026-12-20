# dev-menu-access Specification

## Purpose

Decides who gets the dev menu, the start screen's Dev and Admin buttons and the dev settings kept
in the browser, on each copy of the game, so that only the signed-in admin can tune or test.

## Requirements

### Requirement: Only a signed-in admin has the dev menu

The dev menu, the start screen's Dev and Admin buttons, and the dev settings kept in the browser
SHALL be available only in a browser signed in as admin on the admin page, on a copy of the game
that has a dev menu. Anywhere else there SHALL be no sign of them, and kept dev settings SHALL be
ignored. The dev menu SHALL have no other way in.

#### Scenario: Not signed in

- **WHEN** a browser that is not signed in as admin opens the game
- **THEN** there are no Dev or Admin buttons, the dev menu's keys do nothing, and any kept dev
  settings are not applied

#### Scenario: Signed in

- **WHEN** the admin signs in on the admin page and goes back to the game
- **THEN** the start screen shows the Dev and Admin buttons, and the dev menu opens

#### Scenario: Signed out

- **WHEN** the admin signs out on the admin page and goes back to the game
- **THEN** the Dev and Admin buttons are gone

### Requirement: Which copies have a dev menu

A copy of the game SHALL have a dev menu when it runs under `npm start`, when it is built for
Cloudflare, or when it is built for GitHub Pages with its own admin password. A build that does not
say where it runs, or a Pages build without its password, SHALL have no dev menu, whatever the
browser has kept.

#### Scenario: Build that does not say where it runs

- **WHEN** the game is built without saying where it is deployed, and opened in a browser that
  signed in as admin before
- **THEN** there is no dev menu and there are no Dev or Admin buttons

#### Scenario: Pages build without its password

- **WHEN** the GitHub Pages copy is built without its admin password
- **THEN** nobody can sign in there, and it has no dev menu
