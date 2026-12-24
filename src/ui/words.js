// Pure text decisions, kept apart from the page so they can be tested.
import { isNumber, tokens } from '../../server/words.mjs';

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

// One pair of listens is only an example, so say how often the words that matter were lost over many.
export function manyListens(words, l, answer) {
  if (!l) return 'This is one listen. A hard recording can come out differently each time.';
  const want = new Set(bare(answer || '').map(x => x.replace(/s$/, '')));
  const hit = words.map((w, i) => ({ i, t: w.word.replace(/[.,!?;:]+$/, '').toLowerCase(), loss: l.loss[i], young: l.young[i], lost: w.before.lost })).filter(x => x.lost && bare(x.t).some(y => want.has(y.replace(/s$/, ''))));
  const head = `We played it to the model ${l.draws} times each way, with fresh noise every time. This is a typical one. `;
  const main = hit.length ? `Over all ${l.draws}, ${list(hit.map(x => `“${x.t}” was lost ${n(x.loss, 'time')} with the hearing loss and ${n(x.young, 'time')} without it`))}.` : `Over all ${l.draws}, the middle result was about ${l.middleLoss} of ${words.length} words lost with the hearing loss and ${l.middleYoung} without it.`;
  return head + main + (l.nearlyAll ? ` In ${l.nearlyAll} of them the model caught almost nothing with the hearing loss.` : '') + secondCounts(words, l, hit);
}

// The same words, or the whole announcement, as a second speech model heard them in the same sounds.
function secondCounts(words, l, hit) {
  const s = l.second; if (!s) return '';
  if (hit.length) return ` A second speech model, from NVIDIA, heard the same sounds: it lost ${list(hit.map(x => `“${x.t}” ${n(s.loss[x.i], 'time')} with the hearing loss and ${n(s.young[x.i], 'time')} without it`))}.`;
  const mean = k => Math.round(s[k].reduce((a, b) => a + b, 0) / l.draws);
  return ` A second speech model, from NVIDIA, heard the same sounds: on average it lost ${mean('loss')} of ${words.length} words with the hearing loss and ${mean('young')} without it.`;
}

/** For an announcement of which Whisper wrote nothing in the listen that is played. The number goes between the two parts. */
export const BLANK = ['In the listen you can hear, Whisper wrote nothing. A second speech model caught ', ' on average.'];
export const wroteNothing = l => l?.second ? `${BLANK[0]}${Math.round(l.second.kept.loss)} in 100${BLANK[1]}` : '';

// How much of the loss is the noise, and how much the hearing setting adds.
export function noiseAlone(words, room = 'busy') {
  const a = lostWords(words, 'normal').length, b = lostWords(words, 'before').length;
  // Nothing is added in a quiet place, so noise cannot be blamed there.
  if (room === 'quiet') return b > a ? `${a ? `The speech model missed ${n(a, 'word')} even with typical young hearing.` : 'With typical young hearing nothing was lost.'} The simulated hearing loss cost ${a ? `${b - a} more` : n(b, 'word')}.` : 'Here the simulated hearing loss did no extra harm.';
  if (b > a) return a ? `The noise alone cost ${n(a, 'word')}. The simulated hearing loss cost ${b - a} more.` : `The noise alone cost nothing. The simulated hearing loss cost ${n(b, 'word')}.`;
  if (b === a) return a ? `Both lost ${n(a, 'word')}, so here the noise did the damage, not the hearing loss.` : 'Neither lost a word here.';
  return `Here the simulated hearing loss did no extra harm: ${n(b, 'word')} lost with it and ${a} without it. The noise did the damage.`;
}

// Which of the words lost in the listening are not on the sign? Compares words only; it does not judge the meaning.
// Numbers are left to the check in sign.js, which knows that 15 is fifteen and 40-60 is forty to sixty.
export function notOnSign(words, sign) {
  const key = t => t.toLowerCase().replace(/[^\p{L}\p{N}]/gu, ''), on = new Set(sign.split(/[\s,;/]+/).map(key));
  const number = t => { const p = tokens(t); return p.length > 0 && p.every(isNumber); };
  return words.map(w => w.before.lost && !on.has(key(w.word)) && !number(w.word));
}

// The announcement in the pieces a listener would mishear: neighbouring lost words belong together, up to the end of a sentence.
export function phrases(words, when = 'before') {
  const out = [];
  for (const w of words) {
    const last = out[out.length - 1], lost = w[when].lost;
    if (lost && last?.lost && !last.ended) { last.text += ' ' + w.word; last.heard.push(w[when].heardAs); last.end = w.end; last.count++; }
    else out.push({ lost, text: w.word, heard: lost ? [w[when].heardAs] : [], start: w.start, end: w.end, count: 1 });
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
