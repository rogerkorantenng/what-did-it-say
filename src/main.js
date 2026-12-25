import './styles.css';
import { play, stop, toBuffer, wake } from './ui/player.js';
import { gaps, lostWords, manyListens, notOnSign, wroteNothing } from './ui/words.js';
import { getQuestion } from './question.js';
import { howMuch } from './guess.js';
import { mountOwn } from './ui/own.js';
import { mountTrust } from './ui/trust.js';
import { scene, seaTop, ascent } from './ui/water.js';
import { enter, lower, mountLater } from './later/index.js';

const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const wait = ms => new Promise(r => setTimeout(r, ms));
const nothing = { write() {}, put() {}, set() {}, wordless() {}, lookUp() {}, calm() {}, dim() {} }; // stands in for the scene until there is one, and where there can be none
const FIRST = $('line').firstElementChild.textContent;
let S = null, Q = null, view = 'open', press = 0, sea = nothing, shown = null;

// The later screens build themselves first, so that everything below finds its buttons.
mountLater({ get sea() { return sea; }, item: () => S, show: i => show(i), stop() { if (view === 'play') listen(); else { press++; stop(); } }, back });
/** Puts the scene back as it was when a later screen was opened over it. */
function back() {
  if (!S?.answered && view !== 'ask') return opening();
  if (!S.answered) { // back to the question, with what was caught still on the water
    sea.wordless(byEar, true); sea.write(S.result.words.map(w => w.word)); go('ask');
    if (byEar) S.result.words.forEach((w, i) => sea.set(i, w.before.lost ? 'gone' : 'up', true)); else settle('before');
    return;
  }
  go(view);
  if (view === 'compare') settle($('ear-normal').getAttribute('aria-pressed') === 'true' ? 'normal' : 'before');
}

const wide = () => innerWidth >= 700;
// One text block, one size, in the same place from the first band of light to the last word. It clears the rail, the horizon and the ferry.
function measure() {
  document.body.classList.remove('flat'); if (view === 'open') return spots($('big'), true);
  const box = $('words'); if (!box.children.length) return;
  // Wherever words can be read, they end above the panel, however tall it is. That includes the question, for someone who chose to read.
  const reading = view === 'compare' || (view === 'ask' && !byEar);
  if (reading && (view === 'compare' || wide())) panel = Math.max(panel, innerHeight - $('space').getBoundingClientRect().bottom);
  const end = innerHeight - Math.max(RAIL(), panel) - (wide() ? 34 : 22), most = wide() ? 96 * Math.min(1.4, innerWidth / 1440) : 42, least = wide() ? 22 : 18;
  let top = seaTop() + (wide() ? 40 : 28), size;
  const fit = () => { for (size = most; size >= least; size -= 1) { box.style.fontSize = size + 'px'; if (box.offsetHeight <= end - top) return true; } return false; };
  // Short screens: use the sky as well. Shorter still: the words become plain text above the panel, and the page scrolls.
  let flat = false; if (!fit() || (reading && size < (wide() ? 40 : 26))) { top = 62; flat = !fit(); }
  box.style.top = top + Math.max(0, (end - top - box.offsetHeight) / 2) + 'px';
  spots(box, false); notes();
  const none = view === 'ask' && S.result.words.every(w => w.before.lost && !w.before.heardAs);
  if (reading && (flat || none || (!wide() && (view === 'ask' || size < 26)) || (view === 'ask' && crowded()))) { flow(); document.body.classList.add('flat'); sea.put([...box.children].map(() => ({ x: -999, y: -999, w: 1, size: 1 })), true); } // nothing left on the water
}
/** Does a "heard" label sit on a word that is showing? */
function crowded() {
  const W = [...$('words').querySelectorAll('.up')].map(e => e.getBoundingClientRect());
  return [...$('notes').children].some(n => { const a = n.getBoundingClientRect(); return W.some(b => Math.min(a.right, b.right) - Math.max(a.left, b.left) > -4 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 6); });
}
/** The same words and labels as running text. */
function flow() {
  const W = S.result.words, out = [], at = i => W[i][shown?.[i] ?? 'before'];
  for (let i = 0; i < W.length; i++) {
    if (!at(i).lost) { out.push(W[i].word, ' '); continue; }
    let k = i; while (k + 1 < W.length && at(k + 1).lost) k++;
    const heard = W.slice(i, k + 1).map((_, n) => at(i + n).heardAs).filter(Boolean).join(' ');
    if (S.answered) out.push(el('s', { textContent: W.slice(i, k + 1).map(w => w.word).join(' ') }), ' ');
    out.push(el('i', { textContent: heard ? `heard “${heard}”` : 'not heard' }), ' '); i = k;
  }
  // Nothing at all got through: say so, instead of showing one long gap.
  if (!S.answered && W.every((_, i) => at(i).lost && !at(i).heardAs)) out.splice(0, out.length, 'The speech model caught nothing.', el('small', { textContent: wroteNothing(S.listens) }));
  $('flow').replaceChildren(...out);
}
// A button lights up only once the pointer has really moved; a browser also reports a still pointer when the page changes under it.
let rest = null;
for (const t of ['pointermove', 'pointerdown']) addEventListener(t, e => {
  if (e.pointerType === 'touch') return; const at = `${e.screenX},${e.screenY}`;
  if (t === 'pointermove' && rest !== null && at !== rest) document.body.classList.add('pointing'); rest = at;
}, { passive: true });
let panel = 0; // the tallest the panel has been in this visit, so the words keep their place
const BIG = () => innerWidth >= 1700;
const RAIL = () => BIG() ? 284 : wide() ? 232 : 286;
function spots(root, snap) {
  const r0 = root.getBoundingClientRect(), size = parseFloat(getComputedStyle(root).fontSize), a = ascent(size);
  sea.put([...root.children].map(n => ({ x: r0.left + n.offsetLeft, y: r0.top + n.offsetTop + (n.offsetHeight - a.up - a.down) / 2 + a.up - .8 * size, w: n.offsetWidth, size })), snap);
}
function lay() { $('words').replaceChildren(...S.result.words.flatMap((w, i) => [el('span', { className: 'w off', textContent: w.word }), ' '])); $('words').style.width = wide() ? `${Math.min(innerWidth - 96, 1160 * Math.min(1.4, innerWidth / 1440))}px` : `${innerWidth - 36}px`; }
// How a word stands: up on the water; sunk under it, once the answer is known; a gap, before that; or not there yet.
function stand(i, how, rise) {
  const n = $('words').children[i]; if (!n) return; const was = n.classList.contains('sunk');
  const back = rise && was && how === 'up' && !still; if (was && how === 'sunk') return;
  n.className = 'w ' + how + (back ? ' back' : ''); if (!back) return;
  const b = $('words').getBoundingClientRect(), g = el('div', { className: 'ring' }); g.style.cssText = `left:${b.left + n.offsetLeft + n.offsetWidth / 2}px;top:${b.top + n.offsetTop + n.offsetHeight * .72}px;--w:${n.offsetWidth * 1.35}px`; g.onanimationend = () => g.remove(); document.body.append(g);
  setTimeout(() => n.classList.remove('back'), 1500);
}
// What the model wrote in place of a lost word, set just under it. Neighbours on one line share one label.
function notes() {
  const had = new Set([...$('notes').children].map(n => n.dataset.k)), out = [], W = S?.result?.words ?? [], K = $('words').children, box = $('words').getBoundingClientRect(), size = parseFloat($('words').style.fontSize) || 40, small = BIG() ? 25 : wide() ? 20 : 15;
  for (let i = 0; shown && i < W.length; i++) {
    if (!W[i][shown[i]].lost) continue;
    let k = i; while (k + 1 < W.length && W[k + 1][shown[k + 1]].lost && shown[k + 1] === shown[i] && K[k + 1].offsetTop === K[i].offsetTop) k++;
    const heard = W.slice(i, k + 1).map((w, n) => w[shown[i + n]].heardAs).filter(Boolean).join(' '), gap = K[i].classList.contains('gap');
    const n = el('span', { textContent: heard ? `heard “${heard}”` : 'not heard', className: gap ? 'in' : '' }); n.dataset.k = i + '-' + k + heard; if (!had.has(n.dataset.k)) n.classList.add('new');
    // In a gap too short for the whole label, the heard words stand alone.
    const room = K[k].offsetLeft + K[k].offsetWidth - K[i].offsetLeft; if (gap && heard && n.textContent.length * small * .52 > room) n.textContent = `“${heard}”`;
    n.style.cssText = `left:${box.left + (K[i].offsetLeft + K[k].offsetLeft + K[k].offsetWidth) / 2}px;top:${box.top + K[i].offsetTop + K[i].offsetHeight * (gap ? .5 : 1) - (gap ? 0 : small * .22)}px;font-size:${small}px`; out.push(n); i = k;
  }
  $('notes').replaceChildren(...out);
  if (document.body.classList.contains('flat')) flow();
  // Labels never run off the page or into each other.
  let last = null; for (const n of out) { const r = n.getBoundingClientRect(); let dx = Math.max(10 - r.left, 0) + Math.min(innerWidth - 10 - r.right, 0); if (last && Math.abs(last.top - r.top) < 6) dx = Math.max(dx, last.right + 10 - r.left); if (dx) n.style.left = parseFloat(n.style.left) + dx + 'px'; last = n.getBoundingClientRect(); }
}
function go(name) {
  const dock = $('dock'), h0 = dock.offsetHeight;
  view = name; document.body.dataset.view = name; document.body.classList.remove('pointing');
  $('listen').hidden = !['open', 'play', 'read'].includes(name); $('act').hidden = name !== 'ask'; $('reveal').hidden = name !== 'compare'; $('sign-wrap').hidden = name !== 'sign';
  $('cue').hidden = name !== 'play'; $('rail').style.transform = 'scaleX(0)'; $('words').hidden = !['play', 'read', 'ask', 'compare'].includes(name); $('read').hidden = $('open-check').hidden = name !== 'open'; $('play').className = 'main big';
  $('play').querySelector('.label').textContent = name === 'play' ? 'Stop' : 'Listen';
  $('line').hidden = name !== 'open'; sea.lookUp(name === 'open'); $('sentence').hidden = name === 'open' || name === 'sign'; $('name').tabIndex = name === 'open' ? -1 : 0;
  sea.calm(name === 'sign' ? .12 : name === 'compare' ? .6 : 1); sea.dim(name === 'open' ? .68 : name === 'compare' || (!byEar && ['read', 'ask'].includes(name)) ? .9 : .5);
  const h1 = dock.offsetHeight; if (!still && h0 && h0 !== h1 && name !== 'sign') dock.animate([{ transform: `translateY(${h1 - h0}px)` }, { transform: 'none' }], { duration: 380, easing: 'cubic-bezier(.2,.8,.2,1)' });
  measure();
}
// As heard by a screen reader: after the answer, every lost word says that it was lost and what the model wrote.
const told = when => S.result.words.map(w => w[when].lost ? `${w.word.replace(/[.,]$/, '')} (lost, ${w[when].heardAs ? `the model wrote “${w[when].heardAs}”` : 'the model wrote nothing'})` : w.word).join(' ');
const said = when => S.answered ? told(when) : S.result.words.every(w => w[when].lost && !w[when].heardAs) ? `The speech model caught nothing. ${wroteNothing(S.listens)}`.trim() : gaps(S.result.words.map(w => ({ ...w, before: w[when] }))).map(g => g.gap ? (g.heardAs ? `[gap, heard as “${g.heardAs}”]` : '[gap]') : g.text).join(' ');

async function buffer(which) { S.buffers[which] ??= toBuffer(S.audio[which]); try { return await S.buffers[which]; } catch (e) { S.buffers[which] = null; throw e; } }

/** Plays one version. Every word comes up, or goes under, at the moment it is spoken. */
async function speak(which) {
  const mine = S, me = ++press, words = S.result.words; stop(); wake(); $('sound-state').textContent = '';
  const failed = why => { $('sound-state').textContent = why; go(S.answered ? 'compare' : 'open'); if (!S.answered) opening(); };
  sounding(); let b; try { b = await buffer(which); } catch { if (me === press) failed('The sound did not load. Check your connection and press again.'); return false; }
  if (mine !== S || me !== press) return false;
  // After the answer the sentence stays where it is, and each word changes as it is spoken: that is the gap closing.
  const again = S.answered; if (!again) words.forEach((_, i) => sea.set(i, 'off')); let next = 0; $('live').textContent = 'Playing.';
  const step = i => { $('play').dataset.word = i; const lost = words[i][which].lost; sea.set(i, lost ? (again ? 'under' : 'gone') : 'up', false, again ? 0 : Math.max(.16, words[i].end - words[i].start)); if (again) { stand(i, lost ? 'sunk' : 'up', true); shown = Object.assign([...(shown || words.map(() => which))], { [i]: which }); notes(); } };
  sounding(which);
  const done = await play(b, { key: which, tick: (t, d) => {
    while (next < words.length && t >= words[next].start - .06) step(next++);
    $('play').dataset.at = t / d; $('rail').style.transform = `scaleX(${t / d})`;
  } });
  if (mine !== S || me !== press) return false;
  if (done === null) { failed('Your browser needs one more press before it plays sound. Press Listen again.'); if (S.answered) settle('before'); else $('play').focus(); return false; }
  if (S.answered) settle(which); else $('live').textContent = 'Finished playing.';
  return done;
}
/** The version that is sounding says Stop, in place of its count, for as long as it sounds. */
function sounding(which) {
  for (const [k, id] of [['before', 'loss-count'], ['normal', 'young-count']]) {
    const on = k === which; $('ear-' + k).classList.toggle('on', on);
    $(id).textContent = on ? 'Stop' : `${lostWords(S.result.words, k).length} of ${S.result.words.length} words lost`;
  }
}
function settle(which) {
  S.result.words.forEach((w, i) => { sea.set(i, w[which].lost ? 'under' : 'up', true); stand(i, w[which].lost ? (S.answered ? 'sunk' : 'gap') : 'up', true); });
  shown = S.result.words.map(() => which); notes(); sounding();
  $('sentence').textContent = said(which); $('live').textContent = 'Finished playing.';
}
function opening() {
  shown = null; notes(); sea.wordless(false, true); $('sentence').textContent = ''; const w = (S?.id === 'own' ? 'Would you catch it?' : 'Did you catch it?').split(' '); $('big').replaceChildren(...w.flatMap(t => [el('span', { textContent: t }), ' '])); sea.write(w); go('open'); w.forEach((_, i) => sea.set(i, 'up', true));
}
async function listen() {
  byEar = true; if (view !== 'play') wake();
  if (view === 'play') { press++; stop(); opening(); $('play').focus(); return; }
  shown = null; $('sentence').textContent = ''; if (view === 'open' && !still) { document.body.dataset.view = 'leave'; await wait(380); if (view !== 'open') return; }
  sea.wordless(true, true); sea.write(S.result.words.map(w => w.word)); lay(); go('play');
  if (await speak('before')) { await wait(250); if (view === 'play') ask(); }
}
// For anyone who cannot listen, or would rather not: the same announcement as text, with the gaps left in.
function read() { byEar = false; press++; stop(); sea.wordless(false, true); sea.write(S.result.words.map(w => w.word)); lay(); go('read'); settle('before'); ask(); }
async function ask() {
  const mine = S; $('live').textContent = 'Writing a question about this announcement.';
  const q = Q = await Promise.race([S.question, wait(12000)]); if (mine !== S) return;
  $('live').textContent = '';
  if (!q?.question) return answer(null);
  $('act-h').textContent = q.question;
  $('choices').replaceChildren(...q.choices.map(c => el('button', { type: 'button', className: 'plate', textContent: c, onclick: () => answer(c) })));
  // Someone who reads can weigh three printed answers against the sentence, so they are asked for the words instead.
  $('choices').hidden = !byEar; $('fill').hidden = byEar; $('guess').value = $('fill-note').textContent = '';
  $('again').textContent = byEar ? 'Listen again' : 'Listen instead';
  go('ask'); $('act-h').focus({ preventScroll: true });
}
$('fill').onsubmit = e => { e.preventDefault(); if (!$('guess').value.trim()) { $('fill-note').textContent = 'Type an answer, or press I couldn’t tell.'; $('guess').focus(); return; } answer($('guess').value); };
$('guess').oninput = () => { $('fill-note').textContent = ''; };
async function answer(choice) {
  if (S.answered) return; S.answered = true;
  for (const b of $('choices').children) if (b.textContent === choice) b.classList.add('chosen');
  if (choice && byEar && !still) await wait(300);
  press++; stop(); sea.wordless(false);
  const mine = S, { result } = S, q = Q, asked = !!q?.question, got = !asked || !choice ? 'none' : byEar ? (choice === q.answer ? 'all' : 'none') : howMuch(choice, q.answer, result.words), n = result.words.length;
  // Says plainly why there was no question, before going on.
  const why = q?.reason === 'nothing-to-act-on' ? 'This one asks you to do nothing, so there is no question. ' : 'We could not write a question for this one just now. ';
  $('reveal-h').textContent = !asked ? `${why}Here is what the speech model lost.` : got === 'all' ? 'Yes. Here is what the speech model lost.' : got === 'some' ? `Partly. It was “${q.answer}”. Here is what the speech model lost.` : `It was “${q.answer}”. Here is what the speech model lost.`;
  sounding();
  $('many').textContent = manyListens(result.words, S.listens, q?.answer);
  $('blank').textContent = result.words.every(w => w.before.lost && !w.before.heardAs) ? wroteNothing(S.listens) : ''; $('blank').hidden = !$('blank').textContent;
  $('sign').value = q?.sign || result.transcript; checkSign();
  next(false); $('hear-young').textContent = byEar ? 'Hear it with young hearing' : 'See it with young hearing';
  go('compare'); $('reveal-h').focus({ preventScroll: true });
  // Each band of light opens into its own word, left to right.
  if (byEar && !still) { for (const [i, w] of result.words.entries()) setTimeout(() => { if (view === 'compare' && !byHand && mine === S) { stand(i, w.before.lost ? 'sunk' : 'up'); if (i === n - 1) settle('before'); } }, 120 + i * 70); $('ear-before').setAttribute('aria-pressed', 'true'); $('ear-normal').setAttribute('aria-pressed', 'false'); }
  else ear('before', true);
  // It holds here, with the lost words and what was heard instead, until the visitor asks for the other hearing.
}
let byHand = false, byEar = false;
function ear(which, silent) {
  for (const k of ['before', 'normal']) $('ear-' + k).setAttribute('aria-pressed', String(k === which));
  if (which === 'normal') next(true);
  if (!shown) settle('before'); // pressed while the words were still opening
  if (silent) settle(which); else speak(which);
}
/** The one main button: first the other hearing, and once that has been asked for, the sign. */
function next(sign) { $('hear-young').hidden = sign; $('to-sign').hidden = !sign; }
$('hear-young').onclick = e => {
  byHand = true; const over = document.activeElement === e.currentTarget;
  ear('normal', !byEar); if (over) $('ear-normal').focus({ preventScroll: true }); // someone who chose to read hears nothing they did not ask for
};
for (const k of ['before', 'normal']) $('ear-' + k).onclick = () => { byHand = true; if ($('ear-' + k).classList.contains('on')) { press++; stop(); settle(k); $('live').textContent = 'Stopped.'; } else ear(k); };
// Speaks up only when a word that carries meaning is missing from the sign.
const SMALL = /^(a|an|the|at|on|in|to|of|for|and|or|is|are|be|you|your|we|our|this|that|it|any|please)$/i;
function checkSign() {
  const off = notOnSign(S.result.words, $('sign').value), miss = S.result.words.filter((_, i) => off[i]).map(w => w.word.replace(/[.,!?;:]+$/, '')).filter(w => !SMALL.test(w));
  $('sign-check').textContent = miss.length ? `Not on the sign: ${miss.map(w => `“${w}”`).join(', ')}.` : '';
}
$('sign').oninput = checkSign;
$('to-sign').onclick = async e => {
  if (e.detail > 1) return; // the second half of a double press on the button that was here before
  press++; stop(); shown = null; notes(); S.result.words.forEach((_, i) => { sea.set(i, 'up', true); setTimeout(() => stand(i, 'up', true), i * 40); }); sea.calm(.1); document.body.dataset.view = 'whole';
  // The sentence stands on the water until the wall has come up over it.
  const mine = S; await wait(still ? 0 : 1000); if (mine !== S || view !== 'compare') return;
  go('sign'); $('sign-h').focus({ preventScroll: true });
  if (!still) { $('words').hidden = false; await wait(700); if (mine !== S || view !== 'sign') return; $('words').hidden = true; }
  S.result.words.forEach((_, i) => sea.set(i, 'off'));
};
$('restart').onclick = $('name').onclick = () => { if (!S) return; if (view === 'sign') lower(); show(S); };
$('play').onclick = listen; $('read').onclick = read; $('again').onclick = listen; $('give-up').onclick = () => answer(null);
for (const k of ['check', 'own', 'trust']) $('open-' + k).onclick = () => enter(k);
for (const b of document.querySelectorAll('[data-shut]')) b.onclick = () => b.closest('dialog').close();

export async function show(item, under = false) { // under: a later screen is open over it, and stays open
  stop(); press++; byHand = false; Q = null; $('sound-state').textContent = ''; $('reload').hidden = true; if (!under) { $('own').close(); document.body.classList.remove('away'); } // now, not on the close event: a hidden page cannot take the focus
  S = { ...item, buffers: {}, answered: false }; panel = 0;
  for (const b of $('picker').children) b.setAttribute('aria-pressed', String(b.dataset.id === S.id));
  $('line').firstElementChild.textContent = S.id === 'own' ? 'Your own announcement is ready.' : S.line || FIRST;
  $('play').disabled = $('read').disabled = false; S.question = getQuestion(S.result, { prepared: S.id !== 'own' }).catch(() => null); buffer('before').catch(() => {}); opening();
  const early = window.early.ready('play', 'read'); if (early) $(early).click();
}
// Tries three times, for a connection that drops.
async function get(url) {
  for (let n = 1; ; n++) try { const r = await fetch(url); if (!r.ok) throw new Error(r.status); return await r.json(); } catch (e) { if (n > 2) throw e; await wait(n * 1000); }
}
async function start() {
  // Your own and About need neither the lettering, the scene nor the announcements.
  mountOwn(show, () => { if (S?.id === 'own') { press++; stop(); } }); mountTrust($('trust-body'));
  const first = window.early.ready('open-check', 'open-own', 'open-trust'); if (first) enter(first.slice(5));
  // The scene draws with the typefaces, so it waits for them, but not for ever.
  await Promise.race([Promise.all([document.fonts.load('100px "Gloock"', 'Wa'), document.fonts.load('500 16px "Hanken Grotesk"')]).catch(() => {}), wait(4000)]);
  try { sea = scene($('water'), $('lettering'), { still }); } catch (e) { console.warn(e.message); sea = nothing; document.body.classList.add('plain'); }
  new ResizeObserver(measure).observe($('space')); addEventListener('resize', () => { if (S && view !== 'open') { const old = [...$('words').children].map(n => n.className); lay(); old.forEach((c, i) => { $('words').children[i].className = c; }); } measure(); });
  try {
    const list = await get('/samples/index.json'); mountTrust($('trust-body'), list);
    const load = async m => ({ ...m, result: await get(`/samples/${m.id}/result.json`), audio: { before: `/samples/${m.id}/before.wav`, normal: `/samples/${m.id}/normal.wav` } });
    $('picker').replaceChildren(...list.map(m => { const b = el('button', { type: 'button', className: 'second', textContent: m.title, onclick: async () => { try { show(await load(m)); } catch { $('own-error').textContent = 'That announcement did not load. Try again.'; } } }); b.dataset.id = m.id; return b; }));
    const one = await load(list[0]), under = !!document.querySelector('dialog.later[open]');
    if (!S) show(one, under); if (under) { sea.calm(.14); sea.dim(.5); sea.lookUp(false); }
  } catch {
    window.early.ready('play', 'read'); if (S) return; // their own announcement is already up
    if (!document.querySelector('dialog.later[open]')) opening();
    $('play').disabled = $('read').disabled = true; $('sound-state').textContent = 'The announcements did not load. Reload the page, or use your own.'; $('reload').hidden = false;
  }
}
start();
