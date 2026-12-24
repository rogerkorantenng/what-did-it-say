import '@fontsource/hammersmith-one/400.css';
import '@fontsource/cabin/400.css';
import '@fontsource/cabin/600.css';
import './styles.css';
import { drawStrip, describeStrip } from './ui/strip.js';
import { play, stop, playing, toBuffer } from './ui/player.js';
import { liftGroups, verdict, secondOpinion, gaps, phrases, lostWords } from './ui/words.js';
import { getQuestion } from './question.js';
import { mountOwn } from './ui/own.js';
import { mountTrust } from './ui/trust.js';
import { mountTreble } from './ui/treble.js';

const $ = id => document.getElementById(id);
const still = matchMedia('(prefers-reduced-motion: reduce)');
let S = null;       // the announcement on the platform now
let turn = 0;

const PEOPLE = {
  typical60s: 'someone in their 60s with typical hearing for that age',
  typical70s: 'someone over 70 with typical hearing for that age',
  quarter70s: 'someone whose hearing is worse than three in four people over 70',
};
const PLACES = { quiet: 'in a quiet place', busy: 'in a busy place', packed: 'in a packed place' };

function label(btn, text, on) { btn.querySelector('.label').textContent = text; btn.classList.toggle('on', !!on); }
const secs = t => t.toFixed(1);

function redraw() {
  if (!S) return;
  drawStrip($('strip-before'), S.result.strip.before);
  if (!$('lift').hidden) S.lifted ? drawStrip($('strip-after'), S.result.strip.after, { against: S.result.strip.before }) : drawStrip($('strip-after'), S.result.strip.before);
}

async function buffer(which) {
  S.buffers[which] ??= toBuffer(S.audio[which]);
  try { return await S.buffers[which]; } catch (e) { S.buffers[which] = null; throw e; }
}

async function playWhich(which, { btn, state, canvas, strip, idle, span, against }) {
  const key = which + (span ? span.join() : '');
  if (playing() === key) { stop(); return; }
  stop();
  const mine = S;
  let done = false;
  try {
    const b = await buffer(which);
    if (mine !== S) return;
    if (btn) label(btn, 'Stop', true);
    done = await play(b, {
      key, from: span?.[0], to: span?.[1],
      tick: (t, d) => { drawStrip(canvas, strip, { at: t, against }); state.textContent = `Playing, ${secs(t)} of ${secs(d)} seconds`; },
    });
    if (mine === S) state.textContent = done ? 'Finished playing.' : 'Stopped.';
  } catch (e) { state.textContent = e.message || 'The sound did not play. Try again.'; }
  if (btn) label(btn, idle, false);
  if (mine === S) drawStrip(canvas, strip, { against });
}

function el(tag, props = {}, ...kids) { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; }

export async function show(item) {
  stop();
  const id = ++turn;
  S = { ...item, buffers: {}, lifted: false, question: undefined, answered: false };
  const { result } = S;
  for (const s of ['act', 'reveal', 'lift', 'lift-result', 'sign-wrap']) $(s).hidden = true;
  $('give-up').hidden = false; $('gaps').hidden = true; $('read-gaps').setAttribute('aria-expanded', 'false');
  label($('play-before'), 'Listen', false);
  $('sound-state').textContent = 'Sound is off until you press Listen.';
  $('who').textContent = `${S.where ? S.where + ' ' : ''}You will hear it roughly as ${PEOPLE[result.settings.hearing]} might, ${PLACES[result.settings.room]}.`;
  const c = $('strip-before'); c.setAttribute('aria-label', describeStrip(result.strip.before));
  for (const b of $('picker').children) b.setAttribute('aria-pressed', String(b.dataset.id === S.id));
  const box = $('gaps'); box.replaceChildren();
  const p = el('p');
  for (const g of gaps(result.words)) p.append(g.gap ? el('span', { className: 'gap' }, el('span', { className: 'sr', textContent: 'gap, ' }), g.heardAs ? `sounds like “${g.heardAs}”` : 'nothing clear') : el('span', { textContent: g.text }), ' ');
  box.append(p);
  requestAnimationFrame(redraw);
  S.question = getQuestion(result).catch(() => null);
  await S.question;
  if (id !== turn) return;
}

async function ask() {
  if (S.answered || !$('act').hidden) return;
  const mine = S, q = await S.question;
  if (mine !== S || S.answered) return;
  if (!q?.question) { reveal(null, q); return; }
  $('act-h').textContent = q.question;
  const signs = q.choices.every(c => c.length <= 5);
  $('choices').className = 'choices' + (signs ? ' numbers' : '');
  $('choices').replaceChildren(...q.choices.map(c => el('button', { type: 'button', className: 'platform', textContent: c, onclick: () => reveal(c, q) })));
  $('act').hidden = false;
  $('act-h').focus({ preventScroll: true });
  $('act').scrollIntoView({ behavior: still.matches ? 'auto' : 'smooth', block: 'center' });
}

function reveal(choice, q) {
  if (S.answered) return;
  S.answered = true; stop();
  const { result } = S, asked = !!q?.question, right = asked && choice === q.answer, lost = lostWords(result.words, 'before');
  for (const b of $('choices').children) {
    b.disabled = true;
    if (b.textContent === q?.answer) b.classList.add('right');
    if (b.textContent === choice && !right) b.classList.add('wrong');
  }
  $('give-up').hidden = true;
  $('reveal-h').textContent = !asked ? 'Here is what was said.' : right ? `Yes: “${q.answer}”.` : choice ? `The answer is “${q.answer}”. You chose “${choice}”.` : `The answer is “${q.answer}”.`;
  $('reveal-sub').textContent = asked ? (/^You /.test(q.ifMissed) ? 'Miss that, and y' + q.ifMissed.slice(1) : q.ifMissed) : q?.message || '';
  const w = $('board-words'); w.replaceChildren();
  phrases(result.words).forEach(x => {
    const b = el('button', { type: 'button', className: 'word' + (x.lost ? ' lost' : '') }, el('span', { className: 'said', textContent: x.text }));
    if (x.lost) b.append(' ', el('span', { className: 'as', textContent: x.heardAs ? `heard “${x.heardAs}”` : 'not heard' }));
    b.onclick = () => playWhich('before', { state: $('board-note'), canvas: $('strip-before'), strip: result.strip.before, span: [Math.max(0, x.start - .12), x.end + .12] });
    w.append(b, ' ');
  });
  $('wrote').textContent = result.heard.before.trim() ? `Read in one go, it came out as: “${result.heard.before.trim()}”` : 'The speech model wrote down nothing at all.';
  $('board-note').textContent = `This is what a speech model heard through the simulation, not what a listener reported. It lost ${lost.length} of ${result.words.length} words. Press any part to hear how it sounded.${result.transcriptSource === 'model' ? ' The full wording is the model’s own reading of the clear recording, so it may contain mistakes.' : ''}`;
  $('reveal').hidden = false; $('lift').hidden = false;
  label($('do-lift'), 'Raise the treble and listen', false);
  $('lift-state').textContent = '';
  drawStrip($('strip-after'), result.strip.before);
  $('strip-after').setAttribute('aria-label', 'Before raising the treble. ' + describeStrip(result.strip.before));
  if (q?.sign) {
    $('sign').textContent = q.sign;
    $('sign-note').textContent = 'Claude Haiku wrote this sign from the announcement. Every number, time and name on it was then checked against the words spoken.';
    $('sign-wrap').hidden = false;
  }
  $('reveal-h').focus({ preventScroll: true });
  $('reveal').scrollIntoView({ behavior: still.matches ? 'auto' : 'smooth', block: 'start' });
}

function rise() {
  const { before, after } = S.result.strip, c = $('strip-after');
  if (still.matches) { drawStrip(c, after, { against: before }); return Promise.resolve(); }
  const t0 = performance.now(), mine = S;
  return new Promise(done => {
    const f = t => { if (mine !== S) return done(); const k = Math.min(1, Math.max(0, (t - t0) / 700)); drawStrip(c, after, { from: before, mix: 1 - (1 - k) ** 3 }); if (k < 1) requestAnimationFrame(f); else { drawStrip(c, after, { against: before }); done(); } };
    requestAnimationFrame(f);
  });
}

function showLiftResult() {
  const { result } = S, g = liftGroups(result.words);
  $('strip-after').setAttribute('aria-label', 'After raising the treble. ' + describeStrip(result.strip.after));
  $('lift-verdict').textContent = verdict(g);
  const dl = $('lift-words'); dl.replaceChildren();
  for (const [name, list, cls] of [['Came back', g.back, 'back'], ['Still lost', g.still, 'still'], ['Newly lost', g.newly, 'newly']])
    if (list.length) dl.append(el('dt', { textContent: name, className: cls }), el('dd', { textContent: list.join(', ') }));
  const s = secondOpinion(result.words);
  $('second').textContent = s || ''; $('second').hidden = !s;
  $('lift-result').hidden = false;
  const notes = [...(result.notes || [])];
  if (!result.heard.after.trim()) notes.push('With the treble raised, the speech model wrote down nothing at all. A person would probably still catch something.');
  $('lift-notes').replaceChildren(...notes.map(t => el('li', { textContent: t })));
}

const beforeOpts = () => ({ btn: $('play-before'), idle: 'Listen again', state: $('sound-state'), canvas: $('strip-before'), strip: S.result.strip.before });
$('play-before').onclick = async () => { const again = playing() === 'before'; await playWhich('before', beforeOpts()); if (!again) ask(); };
$('read-gaps').onclick = () => { const g = $('gaps'); g.hidden = !g.hidden; $('read-gaps').setAttribute('aria-expanded', String(!g.hidden)); if (!g.hidden) ask(); };
$('give-up').onclick = async () => reveal(null, await S.question);
$('do-lift').onclick = async () => {
  if (playing() === 'after') { stop(); return; }
  stop();
  if (!S.lifted) { S.lifted = true; await rise(); showLiftResult(); }
  playWhich('after', { btn: $('do-lift'), idle: 'Listen with raised treble', state: $('lift-state'), canvas: $('strip-after'), strip: S.result.strip.after, against: S.result.strip.before });
};
$('replay-before').onclick = () => playWhich('before', { state: $('lift-state'), canvas: $('strip-after'), strip: S.result.strip.before }).then(() => { if (S.lifted && !playing()) drawStrip($('strip-after'), S.result.strip.after, { against: S.result.strip.before }); });
new ResizeObserver(() => { if (!playing()) redraw(); }).observe(document.querySelector('main'));

async function start() {
  try {
    const list = await (await fetch('/samples/index.json')).json();
    mountTrust($('trust-body'), list);
    const load = async m => ({ ...m, result: await (await fetch(`/samples/${m.id}/result.json`)).json(), audio: { before: `/samples/${m.id}/before.wav`, after: `/samples/${m.id}/after.wav` } });
    if (list.length > 1) $('picker').replaceChildren(...list.map(m => { const b = el('button', { type: 'button', textContent: m.title, onclick: async () => { try { show(await load(m)); } catch { $('sound-state').textContent = 'That announcement did not load. Try again.'; } } }); b.dataset.id = m.id; return b; }));
    await show(await load(list[0]));
  } catch { $('sound-state').textContent = 'The announcements did not load. Reload the page, or use your own below.'; }
}
mountOwn(show);
mountTreble($('lift-found'), $('lift-why'));
mountTrust($('trust-body'));
start();
