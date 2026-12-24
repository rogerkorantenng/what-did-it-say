// One stop for the Tab key in a row of buttons, and the arrow keys, Home and End to move along it.
export function rove(row, pick = 'button') {
  const all = () => [...row.querySelectorAll(pick)].filter(b => !b.hidden && !b.disabled);
  const only = b => { for (const x of all()) x.tabIndex = x === b ? 0 : -1; };
  only(all()[0]);
  row.addEventListener('focusin', e => { const b = e.target.closest(pick); if (b) only(b); });
  row.addEventListener('keydown', e => {
    const list = all(), i = list.indexOf(e.target.closest(pick)), to = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: list.length - 1 }[e.key];
    if (i < 0 || to === undefined) return; e.preventDefault(); list[Math.max(0, Math.min(list.length - 1, to))].focus();
  });
}
/** What a screen reader says for one word: a lost word says so, and what the model wrote in its place. */
export const sayWord = (w, which = 'before') => !w[which].lost ? w.word : `${w.word.replace(/[.,!?;:]+$/, '')}, lost, ${w[which].heardAs ? `the model wrote “${w[which].heardAs}”` : 'the model wrote nothing'}`;
