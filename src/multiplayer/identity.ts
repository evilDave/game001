import { MULTIPLAYER_CONFIG } from '../config/multiplayer';

const { storage } = MULTIPLAYER_CONFIG;

/** The name this browser last played under, or an empty string. */
export function savedName(): string {
  return localStorage.getItem(storage.name) ?? '';
}

export function saveName(name: string): void {
  localStorage.setItem(storage.name, name);
}

/**
 * This browser's own random identifier, made the first time it is needed and kept. Sent when
 * starting or joining a game, so the admin's history can tell people apart.
 */
export function browserId(): string {
  let id = localStorage.getItem(storage.browserId);
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem(storage.browserId, id);
  }
  return id;
}
