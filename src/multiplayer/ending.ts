import type { PlayerId, RoundResult } from '../../shared/protocol';
import { MULTIPLAYER_CONFIG } from '../config/multiplayer';
import type { Ending } from './roundState';
import { formatTime } from '../formatTime';
import { levelTimesText } from '../levelTimes';

const TEXT = MULTIPLAYER_CONFIG.text.ending;

/** Names as a list: "John", "John and Sam", "John, Sam and Ana". */
function listNames(names: string[]): string {
  if (names.length <= 1) return names.join('');
  return names.slice(0, -1).join(TEXT.namesSeparator) + TEXT.namesLastSeparator + names.at(-1)!;
}

/**
 * What the end screen says to player `you` about how a round ended: a title, and a line under it
 * (each level's time, or the score) if there is one.
 */
export function endingText(
  ending: Ending,
  you: PlayerId | undefined,
  nameOf: (id: PlayerId) => string,
): { title: string; detail?: string } {
  if (ending.outcome === 'won') {
    return {
      title: TEXT.won.replace('{time}', formatTime(ending.seconds)),
      detail: levelTimesText(ending.levelTimes),
    };
  }
  if (you !== undefined && ending.abandoned.includes(you)) return { title: TEXT.leftBehind };
  return {
    title: TEXT.abandoned.replace('{names}', listNames(ending.abandoned.map(nameOf))),
    detail: TEXT.score
      .replace('{escaped}', String(ending.escaped.length))
      .replace('{total}', String(ending.escaped.length + ending.abandoned.length)),
  };
}

/** How a round ended, as the host reports it for the admin's history. */
export function roundResult(ending: Ending, nameOf: (id: PlayerId) => string): RoundResult {
  if (ending.outcome === 'won') return { outcome: 'won', seconds: ending.seconds };
  return {
    outcome: 'abandoned',
    seconds: ending.seconds,
    escaped: ending.escaped.length,
    of: ending.escaped.length + ending.abandoned.length,
    abandoned: ending.abandoned.map(nameOf),
  };
}
