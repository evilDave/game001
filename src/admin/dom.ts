/**
 * Small helpers for drawing the admin page. Names and addresses come from players and the
 * network, so everything is written as text, never as HTML.
 */

/** A table cell's content: plain text, or an element. */
export type Cell = string | HTMLElement;

export function table(columns: readonly string[], rows: Cell[][]): HTMLTableElement {
  const result = document.createElement('table');
  const head = result.createTHead().insertRow();
  for (const column of columns) {
    const th = document.createElement('th');
    th.textContent = column;
    head.append(th);
  }
  const body = result.createTBody();
  for (const row of rows) {
    const tr = body.insertRow();
    for (const cell of row) tr.insertCell().append(cell);
  }
  return result;
}

export function paragraph(text: string, className: string): HTMLParagraphElement {
  const p = document.createElement('p');
  p.className = className;
  p.textContent = text;
  return p;
}

export function address(value: string): HTMLElement {
  const span = document.createElement('span');
  span.className = 'address';
  span.textContent = value;
  return span;
}

/** A moment, in the admin's own time zone: the time today, or the date and time before today. */
export function when(at: number): string {
  const date = new Date(at);
  const today = new Date().toDateString() === date.toDateString();
  return today ? date.toLocaleTimeString() : date.toLocaleString();
}
