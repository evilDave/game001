import type { PlayerId, PlayerInfo } from '../../shared/protocol';
import { MULTIPLAYER_CONFIG } from '../config/multiplayer';
import type { CardText } from './ending';
import type { RoundState } from './roundState';

const TEXT = MULTIPLAYER_CONFIG.text.out;

/**
 * The card a player waits on once they are out of the level, through the crack or caught by the
 * creature: every player in `players` as `state` has them, out, caught or still inside, and
 * whether they hold a key. `you` is this player, whom the creature caught if `youWereCaught` (as
 * their own browser saw it, before the host's word).
 */
export function outCardText(
  players: ReadonlyMap<PlayerId, PlayerInfo>,
  state: RoundState,
  you?: PlayerId,
  youWereCaught = false,
): CardText {
  const lines = [...players.values()]
    .sort((a, b) => a.id - b.id)
    .map((player) => {
      const caught = state.caught.has(player.id) || (player.id === you && youWereCaught);
      const line = caught
        ? TEXT.player.caught
        : state.escaped.has(player.id)
          ? TEXT.player.out
          : state.holders.has(player.id)
            ? TEXT.player.withKey
            : TEXT.player.withoutKey;
      return line.replace('{name}', player.name + (player.id === you ? TEXT.you : ''));
    });
  return { title: youWereCaught ? TEXT.caughtTitle : TEXT.title, lines };
}
