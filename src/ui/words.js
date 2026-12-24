// Pure text decisions, kept apart from the page so they can be tested.
export const lostWords = (words, when) => words.filter(w => w[when].lost);

export function liftGroups(words) {
  const g = { back: [], still: [], newly: [] };
  for (const w of words) {
    if (w.before.lost && !w.after.lost) g.back.push(w.word);
    else if (w.before.lost && w.after.lost) g.still.push(w.word);
    else if (!w.before.lost && w.after.lost) g.newly.push(w.word);
  }
  return g;
}

const n = (k, one, many = one + 's') => `${k} ${k === 1 ? one : many}`;

export function verdict({ back, still, newly }) {
  const lost = back.length + still.length;
  if (!lost && !newly.length) return 'Nothing was lost here, so there was nothing to bring back.';
  if (!lost) return `Nothing was lost before, but ${n(newly.length, 'word')} went missing after.`;
  if (!back.length && !newly.length) return `Raising the treble did not help. ${lost === 1 ? 'The lost word is' : `All ${lost} lost words are`} still lost.`;
  if (newly.length > back.length) return `It got worse: ${n(back.length, 'word')} came back and ${newly.length} went missing.`;
  if (newly.length === back.length) return `No better overall: ${n(back.length, 'word')} came back and ${newly.length} went missing.`;
  return `${back.length} of ${n(lost, 'lost word')} came back${newly.length ? `, and ${newly.length} went missing` : ''}.`;
}

export function secondOpinion(words) {
  if (!words.length || !words[0].second) return null;
  // Words it misread even in the untouched recording say nothing about hearing, so they are left out.
  const all = words.length; words = words.filter(w => !w.second.clear?.lost);
  if (words.length < all / 2) return 'A second speech model could not follow even the untouched recording, so it cannot check this one.';
  const c = k => words.filter(w => w.second[k].lost).length, a = c('before'), b = c('after');
  const head = `A second speech model, built by a different team, listened too. Of the ${words.length} words it understood in the untouched recording, it lost ${a} before the treble was raised and ${b} after. `;
  const d1 = words.filter(w => w.after.lost).length - words.filter(w => w.before.lost).length, d2 = b - a;
  if (Math.sign(d1) === Math.sign(d2)) return head + 'The two agree on the direction.';
  return head + 'The two do not agree, so treat this result with care.';
}

// Runs of lost words become one gap, showing what was heard in its place.
export function gaps(words) {
  const out = [];
  for (const w of words) {
    const last = out[out.length - 1];
    if (!w.before.lost) { if (last && !last.gap) last.text += ' ' + w.word; else out.push({ gap: false, text: w.word }); continue; }
    const h = w.before.heardAs || '';
    if (last?.gap) { if (h && !last.heard.includes(h)) last.heard.push(h); last.count++; } else out.push({ gap: true, count: 1, heard: h ? [h] : [] });
  }
  return out.map(o => o.gap ? { gap: true, count: o.count, heardAs: o.heard.join(' ') } : o);
}
