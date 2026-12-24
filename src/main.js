import './styles.css';
import { play, stop, toBuffer } from './ui/player.js';
import { gaps, lostWords, manyListens, notOnSign } from './ui/words.js';
import { getQuestion } from './question.js';
import { mountOwn } from './ui/own.js';
import { mountTrust } from './ui/trust.js';
import { scene } from './ui/water.js';
import { enter, mountLater } from './later/index.js';

const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const wait = ms => new Promise(r => setTimeout(r, ms));
const FIRST = $('line').firstElementChild.textContent;
let S = null, Q = null, view = 'open', press = 0, sea = null, shown = null;

// The later screens build themselves first, so that everything below finds its buttons.
mountLater({ get sea() { return sea; }, item: () => S, show: i => show(i), stop() { if (view === 'play') listen(); else { press++; stop(); } }, back });
/** Puts the scene back as it was when a later screen was opened over it. */
function back() {
  if (!S?.answered) return opening();
  sea.wordless(false, true); sea.write(S.result.words.map(w => w.word)); go(view);
  if (view === 'compare') settle($('ear-normal').getAttribute('aria-pressed') === 'true' ? 'normal' : 'before');
}

const nothing = { write() {}, room() {}, set() {}, wordless() {}, sail() {}, lookUp() {}, calm() {}, dim() {}, where: () => null, sameLine: () => false };
function measure() {
  if (view === 'open') { const b = $('big').getBoundingClientRect(); sea.room({ x: b.left - 8, y: b.top, w: b.width + 16, h: b.height }, true); return notes(); }
  const r = $('space').getBoundingClientRect(), side = innerWidth < 700 ? 22 : Math.max(48, innerWidth * .055);
  sea.room({ x: side, y: r.top, w: innerWidth - 2 * side, h: Math.max(80, r.height - 16) }); notes();
}
// What was caught in place of a lost word, set in the gap it left. Shown only once the answer is known.
function notes() {
  const out = [], W = S?.result?.words ?? [];
  for (let i = 0; shown && i < W.length; i++) {
    if (!W[i][shown[i]].lost) continue;
    let k = i; while (k + 1 < W.length && W[k + 1][shown[k + 1]].lost && shown[k + 1] === shown[i] && sea.sameLine(i, k + 1)) k++;
    const at = sea.where(i, k), heard = W.slice(i, k + 1).map((w, n) => w[shown[i + n]].heardAs).filter(Boolean).join(' '), text = heard ? `“${heard}”` : 'nothing';
    if (at) { const n = el('span', { textContent: text }), size = Math.max(15, Math.min(38, at.size * .36, (at.w + at.size * .3) / (text.length * .47))); n.style.cssText = `left:${at.x}px;top:${at.y}px;font-size:${size}px`; if (!heard) n.className = 'none'; out.push(n); }
    i = k;
  }
  $('notes').replaceChildren(...out);
}
function go(name) {
  view = name; document.body.dataset.view = name;
  $('listen').hidden = !['open', 'play', 'read'].includes(name); $('act').hidden = name !== 'ask'; $('reveal').hidden = name !== 'compare'; $('sign-wrap').hidden = name !== 'sign';
  $('cue').hidden = name !== 'play'; $('rail').style.transform = 'scaleX(0)'; if (name === 'open' || name === 'sign') sea.sail(0); $('read').hidden = name !== 'open'; $('play').className = 'main big';
  $('play').querySelector('.label').textContent = name === 'play' ? 'Stop' : 'Listen';
  $('line').hidden = name !== 'open'; sea.lookUp(name === 'open'); $('sentence').hidden = name === 'open' || name === 'sign';
  sea.calm(name === 'sign' ? .12 : name === 'compare' ? .6 : 1); sea.dim(name === 'open' ? .25 : .5);
  measure();
}
// As heard by a screen reader: after the answer, every lost word says that it was lost and what the model wrote.
const told = when => S.result.words.map(w => w[when].lost ? `${w.word.replace(/[.,]$/, '')} (lost, ${w[when].heardAs ? `the model wrote “${w[when].heardAs}”` : 'the model wrote nothing'})` : w.word).join(' ');
const said = when => S.answered ? told(when) : gaps(S.result.words.map(w => ({ ...w, before: w[when] }))).map(g => g.gap ? (g.heardAs ? `[gap, heard as “${g.heardAs}”]` : '[gap]') : g.text).join(' ');

async function buffer(which) { S.buffers[which] ??= toBuffer(S.audio[which]); try { return await S.buffers[which]; } catch (e) { S.buffers[which] = null; throw e; } }

/** Plays one version. Every word comes up, or goes under, at the moment it is spoken. */
async function speak(which) {
  const mine = S, me = ++press, words = S.result.words; stop(); $('sound-state').textContent = '';
  for (const k of ['before', 'normal']) $('ear-' + k).classList.remove('on');
  let b; try { b = await buffer(which); } catch { if (me === press) { $('sound-state').textContent = 'The sound did not load. Check your connection and press again.'; go(S.answered ? 'compare' : 'open'); if (!S.answered) opening(); } return false; }
  if (mine !== S || me !== press) return false;
  // After the answer the sentence stays where it is, and each word changes as it is spoken: that is the gap closing.
  const again = S.answered; if (!again) words.forEach((_, i) => sea.set(i, 'off')); let next = 0; $('live').textContent = 'Playing.';
  const step = i => { $('play').dataset.word = i; sea.set(i, words[i][which].lost ? (again ? 'under' : 'gone') : 'up', false, again ? 0 : Math.max(.16, words[i].end - words[i].start)); if (again) { shown = Object.assign([...(shown || words.map(() => which))], { [i]: which }); notes(); } };
  $('ear-' + which).classList.add('on');
  const done = await play(b, { key: which, tick: (t, d) => {
    while (next < words.length && t >= words[next].start - .06) step(next++);
    sea.sail(t / d); $('play').dataset.at = t / d; $('rail').style.transform = `scaleX(${t / d})`;
  } });
  if (mine !== S || me !== press) return false;
  if (S.answered) settle(which); else $('live').textContent = 'Finished playing.';
  return done;
}
function settle(which) {
  S.result.words.forEach((w, i) => sea.set(i, w[which].lost ? (S.answered ? 'under' : 'gone') : 'up', true));
  shown = S.result.words.map(() => which); notes(); for (const k of ['before', 'normal']) $('ear-' + k).classList.remove('on');
  $('sentence').textContent = said(which); $('live').textContent = 'Finished playing.';
}
function opening() {
  shown = null; notes(); sea.wordless(false, true); $('sentence').textContent = ''; const w = 'Did you catch it?'.split(' '); sea.write(w, true); w.forEach((_, i) => sea.set(i, 'up', true)); go('open');
}
async function listen() {
  byEar = true;
  if (view === 'play') { press++; stop(); opening(); $('play').focus(); return; }
  shown = null; $('sentence').textContent = ''; sea.wordless(true, true); sea.write(S.result.words.map(w => w.word)); go('play');
  if (await speak('before')) { await wait(still ? 200 : 1100); if (view === 'play') ask(); }
}
// For anyone who cannot listen, or would rather not: the same announcement as text, with the gaps left in.
function read() { byEar = false; press++; stop(); sea.wordless(false, true); sea.write(S.result.words.map(w => w.word)); go('read'); settle('before'); ask(); }
async function ask() {
  const mine = S; $('live').textContent = 'Writing a question about this announcement.';
  const q = Q = await Promise.race([S.question, wait(12000)]); if (mine !== S) return;
  $('live').textContent = '';
  if (!q?.question) return answer(null);
  $('act-h').textContent = q.question;
  $('choices').replaceChildren(...q.choices.map(c => el('button', { type: 'button', className: 'plate', textContent: c, onclick: () => answer(c) })), $('give-up'));
  go('ask'); $('act-h').focus({ preventScroll: true });
}
async function answer(choice) {
  if (S.answered) return; S.answered = true; press++; stop(); sea.wordless(false);
  const mine = S, { result } = S, q = Q, asked = !!q?.question, right = asked && choice === q.answer, n = result.words.length;
  $('reveal-h').textContent = !asked ? 'Here is what our speech model lost.' : right ? 'Yes. Here is what our speech model lost.' : `It was “${q.answer}”. Here is what our speech model lost.`;
  $('loss-count').textContent = `${lostWords(result.words, 'before').length} of ${n} words lost`;
  $('young-count').textContent = `${lostWords(result.words, 'normal').length} of ${n} words lost`;
  $('many').textContent = manyListens(result.words, S.listens, q?.answer);
  $('sign').value = q?.sign || result.transcript; checkSign();
  go('compare'); $('reveal-h').focus({ preventScroll: true });
  ear('before', true); await wait(2600); if (view !== 'compare' || byHand || mine !== S) return;
  // Someone who chose to read hears nothing they did not ask for.
  if (byEar) return ear('normal');
  ear('normal', true);
}
let byHand = false, byEar = false;
function ear(which, silent) {
  for (const k of ['before', 'normal']) $('ear-' + k).setAttribute('aria-pressed', String(k === which));
  if (silent) settle(which); else speak(which);
}
for (const k of ['before', 'normal']) $('ear-' + k).onclick = () => { byHand = true; if ($('ear-' + k).classList.contains('on')) { press++; stop(); settle(k); $('live').textContent = 'Stopped.'; } else ear(k); };
// Speaks up only when a word that carries meaning is missing from the sign.
const SMALL = /^(a|an|the|at|on|in|to|of|for|and|or|is|are|be|you|your|we|our|this|that|it|any|please)$/i;
function checkSign() {
  const off = notOnSign(S.result.words, $('sign').value), miss = S.result.words.filter((_, i) => off[i]).map(w => w.word.replace(/[.,!?;:]+$/, '')).filter(w => !SMALL.test(w));
  $('sign-check').textContent = miss.length ? `Not on the sign: ${miss.map(w => `“${w}”`).join(', ')}.` : '';
}
$('sign').oninput = checkSign;
$('to-sign').onclick = async () => {
  press++; stop(); shown = null; notes(); S.result.words.forEach((_, i) => sea.set(i, 'up', true)); sea.calm(.1); document.body.dataset.view = 'whole';
  await wait(still ? 0 : 1500); go('sign'); S.result.words.forEach((_, i) => sea.set(i, 'off')); $('sign-h').focus({ preventScroll: true });
};
$('restart').onclick = () => show(S);
$('play').onclick = listen; $('read').onclick = read; $('again').onclick = listen; $('give-up').onclick = () => answer(null);
for (const k of ['own', 'trust']) $('open-' + k).onclick = () => enter(k);
for (const b of document.querySelectorAll('[data-shut]')) b.onclick = () => b.closest('dialog').close();

export async function show(item) {
  stop(); press++; byHand = false; Q = null; $('own').close();
  S = { ...item, buffers: {}, answered: false };
  for (const b of $('picker').children) b.setAttribute('aria-pressed', String(b.dataset.id === S.id));
  $('line').firstElementChild.textContent = S.id === 'own' ? 'Your own announcement is ready.' : FIRST; $('big').textContent = S.id === 'own' ? 'Would you catch it?' : 'Did you catch it?';
  $('play').disabled = $('read').disabled = false; S.question = getQuestion(S.result).catch(() => null); buffer('before').catch(() => {}); opening();
}
async function start() {
  await Promise.all([document.fonts.load('100px "Gloock"', 'Wa'), document.fonts.load('500 16px "Hanken Grotesk"')]).catch(() => {});
  try { sea = scene($('water'), $('lettering'), { still }); } catch (e) { console.warn(e.message); sea = nothing; document.body.classList.add('plain'); }
  new ResizeObserver(measure).observe($('space'));
  mountOwn(show, () => { if (S?.id === 'own') { press++; stop(); } }); mountTrust($('trust-body')); $('play').disabled = $('read').disabled = true;
  try {
    const list = await (await fetch('/samples/index.json')).json(); mountTrust($('trust-body'), list);
    const load = async m => ({ ...m, result: await (await fetch(`/samples/${m.id}/result.json`)).json(), audio: { before: `/samples/${m.id}/before.wav`, normal: `/samples/${m.id}/normal.wav` } });
    $('picker').replaceChildren(...list.map(m => { const b = el('button', { type: 'button', className: 'second', textContent: m.title, onclick: async () => { try { show(await load(m)); } catch { $('own-error').textContent = 'That announcement did not load. Try again.'; } } }); b.dataset.id = m.id; return b; }));
    show(await load(list[0]));
  } catch { opening(); $('sound-state').textContent = 'The announcements did not load. Reload the page, or use your own.'; }
}
start();
