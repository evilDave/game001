import type { CardText } from './multiplayer/ending';

/** What a card over the game is for. */
export type CardKind =
  /** Multiplayer: this player is out of the level, waiting for the others. */
  | 'out'
  /** Multiplayer: a level that is not the last is won, before the next level's name. */
  | 'level-won'
  /** The round is won, until the next one starts. */
  | 'won'
  /** The round is lost, before the first level's name and the start again. */
  | 'lost'
  /** Multiplayer: this player was let in after the round ended, until the next one starts. */
  | 'joined-after';

function element(id: string): HTMLElement {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing #${id} in index.html`);
  return el;
}

/**
 * The live card over the game when a level ends (add-creature-to-multiplayer design.md decision
 * 13): a heading and lines in a panel, with the game in view around it. It takes no clicks, so
 * the mouse stays captured; Esc opens the pause screen over it.
 */
export class Card {
  private readonly card = element('card');
  private readonly title = element('card-title');
  private readonly lines = element('card-lines');
  private readonly hint = element('card-hint');
  private shownKind: CardKind | undefined;

  /** What the card showing is for, if one is. */
  get kind(): CardKind | undefined {
    return this.shownKind;
  }

  get shown(): boolean {
    return this.shownKind !== undefined;
  }

  /** Show `text` as a card of `kind`, with `hint` under it if given. */
  show(kind: CardKind, text: CardText, hint?: string): void {
    this.shownKind = kind;
    // Names are shown as plain text only.
    this.title.textContent = text.title;
    this.lines.replaceChildren(
      ...text.lines.map((line) => {
        const p = document.createElement('p');
        p.textContent = line;
        return p;
      }),
    );
    this.hint.textContent = hint ?? '';
    this.hint.hidden = hint === undefined;
    this.card.hidden = false;
  }

  /** Hide the card while the pause screen is over it (`covered`), and show it again after. */
  setCovered(covered: boolean): void {
    this.card.classList.toggle('covered', covered);
  }

  hide(): void {
    this.shownKind = undefined;
    this.card.hidden = true;
  }
}
