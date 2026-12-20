import type { Pose } from '../../shared/protocol';
import { MULTIPLAYER_CONFIG } from '../config/multiplayer';
import type { CreaturePlace } from '../creatureMind';
import type { SeededMap } from '../level/maps';
import type { RoundSnapshot } from './roundState';

/**
 * The host's round, kept in the browser's storage (localStorage) as it changes, so a host who
 * reloads, or opens the game again, carries the same round on (add-rejoining design.md decision 9).
 */
export interface SavedHostRound {
  /** The game's invite code, and the host's place's secret: the round belongs to that place. */
  code: string;
  secret: string;
  /** The map the round is played on. */
  map: SeededMap;
  /** When the round began, milliseconds since 1970: its clock runs on in real time. */
  startedAt: number;
  /** The round's shared state: the crack, who holds a key, who is out, how it ended. */
  round: RoundSnapshot;
  /** Where the host stood. */
  pose: Pose;
  /**
   * Where the creature stood, if it is on this level (add-creature-to-multiplayer design.md
   * decision 11).
   */
  creature?: CreaturePlace;
}

const KEY = MULTIPLAYER_CONFIG.storage.hostRound;

export function saveHostRound(saved: SavedHostRound): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(saved));
  } catch {
    // Storage not available or full: a reload starts a new round instead.
  }
}

/** The round saved for the host's place with `secret`, if there is a readable one. */
export function loadHostRound(secret: string): SavedHostRound | undefined {
  let saved: SavedHostRound;
  try {
    const text = localStorage.getItem(KEY);
    if (text === null) return undefined;
    saved = JSON.parse(text) as SavedHostRound;
  } catch {
    return undefined;
  }
  const round = saved?.round;
  const pose = saved?.pose;
  const valid =
    saved?.secret === secret &&
    typeof saved.code === 'string' &&
    typeof saved.map?.seed === 'number' &&
    typeof saved.map.level === 'number' &&
    typeof saved.map.settings === 'object' &&
    typeof saved.startedAt === 'number' &&
    Array.isArray(round?.holders) &&
    typeof round.level === 'number' &&
    Array.isArray(round.levelTimes) &&
    Array.isArray(round.escaped) &&
    [pose?.x, pose?.z, pose?.yaw].every((n) => typeof n === 'number' && Number.isFinite(n));
  if (!valid) return undefined;
  // A round left behind someone used to end as abandoned: it is now a win (add-creature-to-
  // multiplayer design.md decision 13).
  const ending = round.ending as unknown as { outcome: string; seconds: number } | undefined;
  if (ending && ending.outcome !== 'won' && ending.outcome !== 'caught') {
    const old = ending as { seconds: number; escaped?: number[]; abandoned?: number[] };
    round.ending = {
      outcome: 'won',
      seconds: old.seconds,
      levelTimes: round.levelTimes,
      escaped: old.escaped,
      caught: round.caught,
      abandoned: old.abandoned,
    };
  }
  // A creature that cannot be read is left where it starts.
  const creature = saved.creature;
  const creatureValid = [creature?.x, creature?.z, creature?.yaw, creature?.walked].every(
    (n) => typeof n === 'number' && Number.isFinite(n),
  );
  return creatureValid ? saved : { ...saved, creature: undefined };
}

/** Forget the round saved for the place with `secret` (left, or the game is over). */
export function forgetHostRound(secret: string): void {
  try {
    const text = localStorage.getItem(KEY);
    if (text === null) return;
    const saved = JSON.parse(text) as Partial<SavedHostRound>;
    if (saved?.secret === secret) localStorage.removeItem(KEY);
  } catch {
    // Unreadable, or storage not available: nothing worth keeping.
    try {
      localStorage.removeItem(KEY);
    } catch {
      // Storage not available.
    }
  }
}
