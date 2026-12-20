import type { PlayerId } from '../../shared/protocol';
import { MULTIPLAYER_CONFIG } from '../config/multiplayer';
import { forgetHostRound } from './hostRound';

/**
 * This browser's place in a multiplayer game, kept in its storage (localStorage) so a reload, a
 * new tab or the browser opened again comes back to it (add-rejoining design.md decision 1). Every tab of the
 * browser shares it: two tabs of one browser are one player, and the newest takes the place.
 */
export interface SavedPlace {
  /** The game's invite code. */
  code: string;
  /** The place's secret, from the server. */
  secret: string;
  isHost: boolean;
  /** This player's number in the game. */
  you: PlayerId;
  name: string;
  /**
   * Set once the connection has ended without leaving (the page hidden or the connection lost):
   * when the place stops being held, milliseconds since 1970.
   */
  until?: number;
}

const KEY = MULTIPLAYER_CONFIG.storage.place;

/** Keep this browser's place (while connected: no hold end). */
export function savePlace(place: SavedPlace): void {
  write(JSON.stringify(place));
}

/**
 * Note that the connection to the place with `secret` ended, so it is held only until `until`.
 * Another tab's newer place is left alone.
 */
export function markPlaceAway(secret: string, until: number): void {
  const place = loadPlace();
  if (place?.secret === secret) savePlace({ ...place, until });
}

/** This browser's place, if it has one that has not run out; one that has run out is forgotten. */
export function loadPlace(): SavedPlace | undefined {
  let place: SavedPlace;
  try {
    const text = localStorage.getItem(KEY);
    if (text === null) return undefined;
    place = JSON.parse(text) as SavedPlace;
  } catch {
    return undefined;
  }
  const valid =
    typeof place?.code === 'string' &&
    typeof place.secret === 'string' &&
    typeof place.isHost === 'boolean' &&
    typeof place.you === 'number' &&
    typeof place.name === 'string' &&
    (place.until === undefined || typeof place.until === 'number');
  if (!valid || (place.until !== undefined && place.until <= Date.now())) {
    clear();
    return undefined;
  }
  return place;
}

/**
 * Forget the place with `secret`, and the host's round kept for it: it left the game, or the game
 * is over for it. Another tab's newer place is left alone.
 */
export function forgetPlace(secret: string): void {
  if (loadPlace()?.secret === secret) clear();
  forgetHostRound(secret);
}

function clear(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Storage not available: nothing was kept.
  }
}

function write(text: string): void {
  try {
    localStorage.setItem(KEY, text);
  } catch {
    // Storage not available or full: this browser cannot come back to the game, as before.
  }
}
