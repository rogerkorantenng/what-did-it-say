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
  if (newly.length > back.length) return `It got worse: ${back.length ? n(back.length, 'word') : 'no words'} came back and ${newly.length} went missing.`;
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

const bare = t => t.toLowerCase().replace(/[^\p{L}\p{N} ]/gu, '').split(/\s+/).filter(x => /\d/.test(x) || (x.length > 2 && !/^(and|the|for|with|from|are|you|your|this|that)$/.test(x)));

// What happened to the words the answer rests on. True whichever answer was chosen.
export function answerLine(words, answer) {
  const want = new Set(bare(answer).map(x => x.replace(/s$/, '')));
  const p = phrases(words).find(q => q.lost && bare(q.text).some(x => want.has(x.replace(/s$/, ''))));
  if (!p) return '';
  const said = p.text.replace(/[.,!?;:]+$/, '');
  return p.heardAs ? `The announcement said “${said}”. Through the simulation, the speech model wrote “${p.heardAs}”.` : `The announcement said “${said}”. Through the simulation, the speech model caught none of it.`;
}

const list = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];

// One listen is only an example, so say how often the words that matter were lost over many.
export function manyListens(words, l, answer) {
  if (!l) return 'This is one listen. A hard recording can come out differently each time.';
  const want = new Set(bare(answer || '').map(x => x.replace(/s$/, '')));
  const hit = words.map((w, i) => ({ t: w.word.replace(/[.,!?;:]+$/, '').toLowerCase(), k: l.lostIn[i] })).filter(x => bare(x.t).some(y => want.has(y.replace(/s$/, ''))));
  const head = `This is listen ${l.shown} of ${l.draws}, each with fresh noise. We show it because it lost a middling number of words. `;
  const main = hit.length ? `Over all ${l.draws}, the model lost ${list(hit.map(x => `“${x.t}” ${x.k === l.draws ? 'every time' : n(x.k, 'time')}`))}.` : `Over all ${l.draws}, the model lost between ${l.fewest} and ${l.most} of the ${words.length} words.`;
  return head + main + (l.nearlyAll ? ` In ${l.nearlyAll} of them it caught almost nothing.` : '');
}

// The announcement in the pieces a listener would mishear: neighbouring lost words belong together, up to the end of a sentence.
export function phrases(words) {
  const out = [];
  for (const w of words) {
    const last = out[out.length - 1], lost = w.before.lost;
    if (lost && last?.lost && !last.ended) { last.text += ' ' + w.word; last.heard.push(w.before.heardAs); last.end = w.end; last.count++; }
    else out.push({ lost, text: w.word, heard: lost ? [w.before.heardAs] : [], start: w.start, end: w.end, count: 1 });
    out[out.length - 1].ended = /[.!?]$/.test(w.word);
  }
  return out.map(({ heard, ended, ...p }) => ({ ...p, heardAs: heard.filter(Boolean).join(' ') }));
}

// The announcement with a gap wherever a phrase was lost, showing what was heard in its place.
export function gaps(words) {
  const out = [];
  for (const p of phrases(words)) {
    const last = out[out.length - 1];
    if (p.lost) out.push({ gap: true, count: p.count, heardAs: p.heardAs });
    else if (last && !last.gap) last.text += ' ' + p.text;
    else out.push({ gap: false, text: p.text });
  }
  return out;
}
