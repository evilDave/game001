import type { PlayerId, RoundResult } from '../../shared/protocol';
import { GAME_CONFIG } from '../config/game';
import { MULTIPLAYER_CONFIG } from '../config/multiplayer';
import type { Ending } from './roundState';
import { formatTime } from '../formatTime';
import { levelTimesText } from '../levelTimes';

const TEXT = MULTIPLAYER_CONFIG.text.ending;

/** What a card over the game says: a heading, and lines under it. */
export interface CardText {
  title: string;
  lines: string[];
}

/** How a won level went: who got out, who the creature caught, and who was left behind. */
export interface LevelOutcomes {
  escaped: PlayerId[];
  caught: PlayerId[];
  abandoned: PlayerId[];
}

/** Names as a list: "John", "John and Sam", "John, Sam and Ana". */
function listNames(names: string[]): string {
  if (names.length <= 1) return names.join('');
  return names.slice(0, -1).join(TEXT.namesSeparator) + TEXT.namesLastSeparator + names.at(-1)!;
}

/**
 * The card for a won level that is not the last, as player `you` sees it, `seconds` after the
 * level started (add-creature-to-multiplayer design.md decision 13).
 */
export function levelWonText(
  outcomes: LevelOutcomes,
  seconds: number,
  you: PlayerId | undefined,
  nameOf: (id: PlayerId) => string,
): CardText {
  return { title: GAME_CONFIG.text.won, lines: wonLines(outcomes, seconds, you, nameOf) };
}

/**
 * What the card says to player `you` about how a round ended: won, with how the last level went
 * and each level's time, or lost.
 */
export function endingText(
  ending: Ending,
  you: PlayerId | undefined,
  nameOf: (id: PlayerId) => string,
): CardText {
  if (ending.outcome === 'caught') {
    return {
      title: GAME_CONFIG.text.lost,
      lines: [TEXT.allCaught, TEXT.allCaughtTime.replace('{time}', formatTime(ending.seconds))],
    };
  }
  const outcomes = {
    escaped: ending.escaped ?? [],
    caught: ending.caught ?? [],
    abandoned: ending.abandoned ?? [],
  };
  return {
    title: GAME_CONFIG.text.won,
    lines: [...wonLines(outcomes, ending.seconds, you, nameOf), levelTimesText(ending.levelTimes)],
  };
}

/**
 * How a won level or round went, as player `you` sees it, `seconds` long: who got out, and the
 * score if not everyone did.
 */
function wonLines(
  { escaped, caught, abandoned }: LevelOutcomes,
  seconds: number,
  you: PlayerId | undefined,
  nameOf: (id: PlayerId) => string,
): string[] {
  const won = TEXT.won;
  const time = (text: string) => text.replace('{time}', formatTime(seconds));
  const names = (text: string, ids: PlayerId[]) =>
    text.replace('{names}', listNames(ids.map(nameOf)));
  if (caught.length === 0 && abandoned.length === 0) return [time(won.everyoneOut)];
  const score = TEXT.score
    .replace('{escaped}', String(escaped.length))
    .replace('{total}', String(escaped.length + caught.length + abandoned.length));
  if (you !== undefined && abandoned.includes(you)) return [time(won.youWereLeft), score];
  if (you !== undefined && caught.includes(you)) return [time(won.youWereCaught), score];
  return [
    time(won.youGotOut),
    ...(caught.length > 0 ? [names(won.othersCaught, caught)] : []),
    ...(abandoned.length > 0 ? [names(won.othersLeft, abandoned)] : []),
    score,
  ];
}

/**
 * How a round ended, as the host reports it for the admin's history. A round won leaving some
 * behind is reported as abandoned, which the history shows as won with those left behind.
 */
export function roundResult(ending: Ending, nameOf: (id: PlayerId) => string): RoundResult {
  if (ending.outcome === 'caught') return { outcome: 'caught', seconds: ending.seconds };
  const caught = (ending.caught ?? []).map(nameOf);
  const abandoned = ending.abandoned ?? [];
  if (abandoned.length === 0) return { outcome: 'won', seconds: ending.seconds, caught };
  const escaped = ending.escaped?.length ?? 0;
  return {
    outcome: 'abandoned',
    seconds: ending.seconds,
    escaped,
    of: escaped + abandoned.length + caught.length,
    abandoned: abandoned.map(nameOf),
    caught,
  };
}
