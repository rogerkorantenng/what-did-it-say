import '@fontsource/hammersmith-one/400.css';
import '@fontsource/cabin/400.css';
import '@fontsource/cabin/600.css';
import './styles.css';
import { drawStrip, describeStrip } from './ui/strip.js';
import { play, stop, playing, toBuffer } from './ui/player.js';
import { liftGroups, verdict, secondOpinion, gaps, phrases, lostWords, answerLine, manyListens, noiseAlone, notOnSign } from './ui/words.js';
import { getQuestion } from './question.js';
import { mountOwn } from './ui/own.js';
import { sign } from '../evidence/question/heldout-result.json';
import { mountTrust } from './ui/trust.js';

const $ = id => document.getElementById(id);
const still = matchMedia('(prefers-reduced-motion: reduce)');
let S = null;       // the announcement on the platform now
let turn = 0;

const PEOPLE = {
  typical60s: 'someone in their 60s with typical hearing for that age',
  typical70s: 'someone over 70 with typical hearing for that age',
  quarter70s: 'someone whose hearing is worse than three in four people over 70',
};
const SHORT = {
  typical60s: 'Typical hearing for the 60s',
  typical70s: 'Typical hearing over 70',
  quarter70s: 'Hearing worse than three in four people over 70',
};
const PLACES = { quiet: 'in a quiet place', busy: 'in a busy place', packed: 'in a packed place' };

function label(btn, text, on) { btn.querySelector('.label').textContent = text; btn.classList.toggle('on', !!on); }
const secs = t => t.toFixed(1);
const tell = t => { $('live').textContent = t; };

function redraw() {
  if (!S) return;
  drawStrip($('strip-before'), S.result.strip.before);
  if (!$('lift').hidden) S.lifted ? drawStrip($('strip-after'), S.result.strip.after, { against: S.result.strip.before }) : drawStrip($('strip-after'), S.result.strip.before);
}

async function buffer(which) {
  S.buffers[which] ??= toBuffer(S.audio[which]);
  try { return await S.buffers[which]; } catch (e) { S.buffers[which] = null; throw e; }
}

let press = 0, loadingKey = null;
async function playWhich(which, { btn, state, canvas, strip, idle, span, against }) {
  const key = which + (span ? span.join() : '');
  if (playing() === key) { stop(); return false; }
  if (loadingKey === key) { press++; loadingKey = null; state.textContent = 'Stopped.'; if (btn) label(btn, btn.dataset.first || idle, false); return false; }
  stop();
  const mine = S, me = ++press;
  loadingKey = key; state.textContent = 'Loading the sound.'; if (btn) label(btn, 'Stop', true);
  let done = false, ok = true;
  try {
    const b = await buffer(which);
    if (mine !== S || me !== press) return false;
    loadingKey = null;
    tell('Playing.');
    done = await play(b, {
      key, from: span?.[0], to: span?.[1],
      tick: (t, d) => { if (canvas) drawStrip(canvas, strip, { at: t, against }); state.textContent = `Playing, ${secs(t)} of ${secs(d)} seconds`; },
    });
    if (mine === S) { state.textContent = done ? 'Finished playing.' : 'Stopped.'; tell(state.textContent); }
  } catch { ok = false; if (me === press) loadingKey = null; if (mine === S && me === press) { state.textContent = 'The sound did not load. Check your connection and press again, or read it with the gaps.'; tell(state.textContent); } }
  if (mine !== S) return false;
  if (btn) label(btn, ok ? idle : btn.dataset.first || idle, false);
  if (canvas) drawStrip(canvas, strip, { against });
  return ok;
}

function el(tag, props = {}, ...kids) { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; }

export async function show(item) {
  stop(); press++; loadingKey = null;
  for (const b of ['hear-loss', 'hear-young']) label($(b), 'Hear this one', false);
  if (item.id === 'own') $('stage').before($('own')); else $('stage').after($('own'));
  $('picker').hidden = item.id === 'own' && !$('picker').children.length;
  const id = ++turn;
  S = { ...item, buffers: {}, lifted: false, question: undefined, answered: false };
  const { result } = S;
  for (const s of ['waiting', 'act', 'reveal', 'lift', 'lift-result', 'sign-wrap']) $(s).hidden = true;
  $('give-up').hidden = false; $('treble').open = false; $('gaps').hidden = true; $('read-gaps').setAttribute('aria-expanded', 'false');
  $('play-before').disabled = $('read-gaps').disabled = false;
  label($('play-before'), 'Listen', false);
  $('sound-state').textContent = 'Sound is off until you press Listen.';
  $('who').textContent = `${S.where ? S.where + ' ' : ''}You will hear it roughly as ${PEOPLE[result.settings.hearing]} might, ${PLACES[result.settings.room]}.`;
  const c = $('strip-before'); c.setAttribute('aria-label', describeStrip(result.strip.before));
  for (const b of $('picker').children) b.setAttribute('aria-pressed', String(b.dataset.id === S.id));
  const box = $('gaps'); box.replaceChildren();
  const p = el('p');
  for (const g of gaps(result.words)) p.append(g.gap ? el('span', { className: 'gap' }, el('span', { className: 'sr', textContent: 'gap, ' }), g.heardAs ? `“${g.heardAs}”` : 'nothing clear') : el('span', { textContent: g.text }), ' ');
  box.append(p);
  requestAnimationFrame(redraw);
  S.question = getQuestion(result).catch(() => null);
  await S.question;
  if (id !== turn) return;
}

async function ask() {
  if (S.answered || !$('act').hidden) return;
  const mine = S, wait = setTimeout(() => { if (mine === S && !S.answered) { $('waiting').hidden = false; tell('Writing a question about this announcement.'); } }, 400);
  const q = await S.question;
  clearTimeout(wait);
  if (mine !== S || S.answered) return;
  $('waiting').hidden = true;
  if (!q?.question) { reveal(null, q); return; }
  $('act-h').textContent = q.question;
  const signs = q.choices.every(c => c.length <= 5);
  $('choices').className = 'choices' + (signs ? ' numbers' : '');
  $('choices').replaceChildren(...q.choices.map(c => el('button', { type: 'button', className: 'platform', textContent: c, onclick: () => reveal(c, q) })));
  $('act').hidden = false;
  $('act-h').focus({ preventScroll: true });
  $('act').scrollIntoView({ behavior: still.matches ? 'auto' : 'smooth', block: 'center' });
}

// The announcement as the speech model caught it with one kind of hearing. Every piece can be played.
function board(root, when) {
  root.replaceChildren();
  for (const x of phrases(S.result.words, when)) {
    const b = el('button', { type: 'button', className: 'word' + (x.lost ? ' lost' : '') }, el('span', { className: 'said', textContent: x.text }));
    if (x.lost) b.append(' ', el('span', { className: 'as', textContent: x.heardAs ? `“${x.heardAs}”` : 'nothing' }));
    b.onclick = () => playWhich(when, { state: $('board-note'), span: [Math.max(0, x.start - .12), x.end + .12] });
    root.append(b, ' ');
  }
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
  $('reveal-h').textContent = !asked ? (result.transcriptSource === 'confirmed' ? 'The words you confirmed.' : 'The whole announcement.') : right ? `Yes: “${q.answer}”.` : choice ? `The answer is “${q.answer}”. You chose “${choice}”.` : `The answer is “${q.answer}”.`;
  $('reveal-sub').textContent = asked ? answerLine(result.words, q.answer) : q?.message || '';
  board($('board-words'), 'before'); board($('young-words'), 'normal');
  $('board-loss-h').textContent = `${SHORT[result.settings.hearing]}, ${PLACES[result.settings.room]}`;
  $('loss-count').textContent = `${lost.length} of ${result.words.length} words lost`;
  $('young-count').textContent = `${lostWords(result.words, 'normal').length} of ${result.words.length} words lost`;
  $('match').textContent = (result.notes || []).find(t => t.startsWith('The typed words')) || ''; $('match').hidden = !$('match').textContent;
  $('noise-alone').textContent = noiseAlone(result.words);
  $('wrote').textContent = result.heard.before.trim() ? `The speech model’s guess, read in one go: “${result.heard.before.trim()}”` : 'The speech model wrote down nothing we could use.';
  $('board-note').textContent = `Under each hollow phrase is what a speech model wrote instead. It is the model’s guess, not something a person with hearing loss reported. It lost ${lost.length} of ${result.words.length} words. Press any part to hear how it sounded.`;
  $('many').textContent = manyListens(result.words, S.listens, q?.answer);
  $('reveal').hidden = false; $('lift').hidden = !result.strip.after;
  label($('do-lift'), 'Raise the treble and listen', false);
  $('lift-state').textContent = '';
  if (result.strip.after) drawStrip($('strip-after'), result.strip.before);
  $('strip-after').setAttribute('aria-label', 'Before raising the treble. ' + describeStrip(result.strip.before));
  $('sign').value = q?.sign || result.transcript; $('sign-wrap').hidden = false;
  $('sign-note').textContent = q?.sign ? `Claude Haiku wrote the short sign. In our test on ${sign.announcements} real announcements, ${sign.carriesAll} signs kept every word we had marked as important, so always show the full wording with it.` : 'This starts as the full wording. Shorten it if you like.';
  checkSign();
  $('reveal-h').focus({ preventScroll: true });
  $('reveal').scrollIntoView({ behavior: still.matches ? 'auto' : 'smooth', block: 'start' });
}

// Marks, in the full wording, the words that were lost in the listening and are not on the sign.
function checkSign() {
  const { words } = S.result, off = notOnSign(words, $('sign').value), k = off.filter(Boolean).length;
  $('full').replaceChildren(...words.flatMap((w, i) => [off[i] ? el('mark', { textContent: w.word }) : w.word, ' ']));
  $('sign-check').textContent = k ? `Marked: ${k === 1 ? '1 word that was' : `${k} words that were`} lost in the listening and ${k === 1 ? 'is' : 'are'} not on the sign. This compares words, not meaning.` : 'Every word that was lost in the listening is on the sign. This compares words, not meaning.';
}
$('sign').oninput = checkSign;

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
    if (list.length) dl.append(el('dt', { textContent: name, className: cls }), el('dd', { textContent: list.map(w => w.replace(/[.,!?;:]+$/, '')).join(', ') }));
  const s = secondOpinion(result.words);
  $('second').textContent = s || ''; $('second').hidden = !s;
  $('lift-result').hidden = false;
  const notes = [...(result.notes || [])];
  if (!result.heard.after.trim()) notes.push('With the treble raised, the speech model wrote down nothing we could use. A person might still catch something.');
  tell($('lift-verdict').textContent);
  $('lift-notes').replaceChildren(...notes.map(t => el('li', { textContent: t })));
}

const beforeOpts = () => ({ btn: $('play-before'), idle: 'Listen again', state: $('sound-state'), canvas: $('strip-before'), strip: S.result.strip.before });
$('play-before').onclick = async () => { const mine = S; if (await playWhich('before', beforeOpts()) && mine === S) ask(); };
$('read-gaps').onclick = () => { const g = $('gaps'); g.hidden = !g.hidden; $('read-gaps').setAttribute('aria-expanded', String(!g.hidden)); if (!g.hidden) ask(); };
$('give-up').onclick = async () => reveal(null, await S.question);
$('skip-question').onclick = () => { $('waiting').hidden = true; reveal(null, { message: 'You went on without a question.' }); };
for (const [id, which] of [['hear-loss', 'before'], ['hear-young', 'normal']])
  $(id).onclick = () => playWhich(which, { btn: $(id), idle: 'Hear this one', state: $('board-note') });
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
    const load = async m => ({ ...m, result: await (await fetch(`/samples/${m.id}/result.json`)).json(), audio: { before: `/samples/${m.id}/before.wav`, normal: `/samples/${m.id}/normal.wav`, after: `/samples/${m.id}/after.wav` } });
    if (list.length > 1) $('picker').replaceChildren(...list.map(m => { const b = el('button', { type: 'button', textContent: m.title, onclick: async () => { try { show(await load(m)); } catch { $('sound-state').textContent = 'That announcement did not load. Try again.'; } } }); b.dataset.id = m.id; return b; }));
    await show(await load(list[0]));
  } catch { $('play-before').disabled = $('read-gaps').disabled = true; $('sound-state').textContent = 'The announcements did not load. Reload the page, or use your own below.'; }
}
mountOwn(show);
$('treble').ontoggle = () => { if ($('treble').open) redraw(); else if (S && playing()) stop(); };
mountTrust($('trust-body'));
start();
