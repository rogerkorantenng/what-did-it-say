// "Check my announcement": for the person who makes it. Write or record it, see the words most often lost,
// get a clearer script with every fact kept, and leave with the script and the sign.
import { el, enter, frame, still } from './index.js';
import './check.css';
import examples from '../announcements.json' with { type: 'json' };
import { factsCaught, missed, soundsSame } from '../caught.js';
import { lostFacts, onSign, orderedNow, promised, saidDifferently, sentences, unconditional, unnamed } from '../facts.js';
import { reword } from '../reword.js';
import { BASIS, riskOf } from '../risk.js';
import { splitWords } from '../engine/align.js';
import { decode, startAnalysis, startTranscribe } from '../ui/live.js';
import { hold, play, stop, toBuffer, wake } from '../ui/player.js';

// The whole result, under every example, so that nobody takes a picked one for the usual: evidence/reword/RULE.md, second test, Whisper.
const WHOLE = 'These examples were picked. Across 27 announcements it had not seen, facts caught went from 34 to 49 in 100: 19 did better, 2 the same and 6 worse.';
const SECONDS = 29, STAGES = { loading: 'Fetching the speech model, once', listening: 'Listening to it through hearing loss' };
const FULL = 'This box is full: it holds 600 characters. Check that the end is there, or do the announcement in two parts.';
const bare = (w) => w.replace(/^[^\p{L}\d]+|[^\p{L}\d]+$/gu, ''), some = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
const button = (id, className, text, onclick) => el('button', { id, type: 'button', className, textContent: text, onclick });

export function mountCheck(app) {
  const box = el('textarea', { id: 'plan', rows: 3, maxLength: 600, spellcheck: true, placeholder: 'Type it as you would say it.' }); box.setAttribute('aria-labelledby', 'check-h'); box.setAttribute('aria-describedby', 'plan-note');
  const note = el('p', { id: 'plan-note' }), oops = el('p', { id: 'check-error', className: 'error' }), status = el('p', { id: 'check-status' }); oops.setAttribute('role', 'alert'); status.setAttribute('role', 'status'); note.setAttribute('role', 'status');
  const tries = el('div', { className: 'tries', role: 'group', ariaLabel: 'Announcements to try' }, el('p', { textContent: 'Or try one of these' }), ...examples.map((x) => { const b = el('button', { type: 'button', className: 'plate', onclick: () => open(x) }, el('b', { textContent: x.place }), el('span', { textContent: x.about })); b.dataset.example = x.id; return b; }));
  const write = el('div', { className: 'write' }, el('div', { className: 'slip' }, box), note, tries);

  const planned = el('p', { id: 'planned' }), basis = el('p', { className: 'basis' });
  const script = el('textarea', { id: 'script', rows: 3, maxLength: 1200, spellcheck: true }), flags = el('div', { id: 'script-flags' }), changed = el('p', { id: 'changed' }); flags.setAttribute('role', 'status'); script.setAttribute('aria-labelledby', 'script-h'); script.setAttribute('aria-describedby', 'script-flags');
  const score = el('div', { id: 'score', hidden: true }), sign = el('textarea', { id: 'plate', rows: 1, maxLength: 600, spellcheck: true }), signNote = el('p', { id: 'plate-note' }); signNote.setAttribute('role', 'status'); sign.setAttribute('aria-labelledby', 'plate-h'); sign.setAttribute('aria-describedby', 'plate-note');
  const facts = el('details', { id: 'facts' });
  const mine = el('section', { className: 'mine' }, el('h3', { textContent: 'The words most at risk' }), planned, basis);
  const better = el('section', { className: 'better' }, el('h3', { id: 'script-h', textContent: 'Read this out' }), el('div', { className: 'slip' }, script), flags, changed);
  const plate = el('section', { className: 'plate-wrap' }, el('h3', { id: 'plate-h', textContent: 'Show this beside you' }), el('div', { className: 'enamel' }, el('i'), el('i'), el('i'), el('i'), sign), signNote);
  const result = el('div', { className: 'result' }, better, plate, score, mine, facts);

  const go = button('make', 'main', 'Make it clearer', () => check()), rec = button('say', 'second', 'Record it', () => record());
  const show = button('show-sign', 'main', 'Show the sign', () => poster()), print = button('print-both', 'second', 'Print both', () => paper()), copy = button('copy', 'second', 'Copy script', () => copyScript()), again = button('another', 'text', 'Check another', () => start(room.dataset.step === 'done')), halt = button('check-stop', 'second', 'Stop', () => cancel());
  const room = frame('check', 'What do you need to announce?', [write, status, oops, result], [el('div', { className: 'row' }, go, rec, halt, show, print, copy, again), el('p', { className: 'approx', textContent: 'Approximate simulation, not a hearing test.' })], true), h = room.querySelector('h2');

  let turn = 0, job = null, recorder = null, sound = null, now = null; // now: {text, reply, facts, before, after} of the result on show
  const lines = (t) => sentences(t).join('\n'); // one sentence a line, so that the reader breathes between them
  const step = (name, title) => { room.dataset.step = name; h.textContent = title; again.textContent = name === 'done' ? 'Check another' : 'Change my wording'; };
  const grow = () => { for (const t of [box, script, sign]) { t.style.height = 'auto'; t.style.height = t.scrollHeight + 2 + 'px'; } };
  function cancel() { turn++; job?.cancel(); job = null; recorder?.stop(); stop(); status.textContent = ''; if (room.dataset.step === 'busy') start(); }
  function start(clear) {
    turn++; job?.cancel(); job = null; stop(); now = null; oops.textContent = status.textContent = ''; step('write', 'What do you need to announce?');
    if (clear) { box.value = note.textContent = ''; sound = null; label(); } grow(); room.querySelector('.stage').scrollTop = 0; if (clear) h.focus({ preventScroll: true });
  }
  const label = () => { rec.textContent = recorder ? 'Stop recording' : sound ? 'Record again' : 'Record it'; rec.classList.toggle('on', !!recorder); };

  /** The visitor's words, with the ones often lost lying under the water, as they do everywhere else on the page. */
  function mark(text, lost) {
    const list = lost ? splitWords(text).map((word, i) => ({ word, marked: lost[i] })) : riskOf(text), marked = list.filter((w) => w.marked);
    planned.replaceChildren(...list.flatMap((w) => [w.marked ? el('mark', { textContent: w.word }) : w.word, ' ']));
    const top = lost ? [] : [...marked].filter((w) => w.from === 'word').sort((a, b) => b.risk - a.risk)[0], heard = top?.heardAs && !top.heardAs.split(' ').some((x) => soundsSame(x, bare(top.word)) || { 1: 'won', 2: 'to', 4: 'for', 8: 'ate' }[bare(top.word)] === x) ? `, and sometimes wrote “${top.heardAs}” instead` : '';
    basis.textContent = lost ? `${some(lost.filter(Boolean).length, 'word')} of ${lost.length} lost when your recording was played through simulated hearing loss in a busy place.`
      : !marked.length ? `None of these words was lost often when we played ${BASIS.sentences} announcement sentences through simulated hearing loss. Record it to measure your own voice.`
      : `Marked from what we measured: we played ${BASIS.sentences} announcement sentences through simulated hearing loss, and a speech model wrote down what it caught.${top?.word ? ` It lost “${bare(top.word)}” ${Math.round(top.risk * 100)} times in 100${heard}.` : ''}`;
    return list.filter((w) => w.marked).map((w) => bare(w.word));
  }

  async function check() {
    const text = box.value.replace(/\s+/g, ' ').trim(); oops.textContent = '';
    if (splitWords(text).length < 3) { oops.textContent = 'Type the announcement first, all of it, as you would say it.'; box.focus(); return; }
    const ready = examples.find((x) => x.text === text); if (ready && !sound) return open(ready);
    const me = ++turn, had = sound; now = { text }; step('busy', 'Writing a clearer version.'); const atRisk = mark(text); h.focus({ preventScroll: true }); room.querySelector('.stage').scrollTop = 0;
    status.textContent = had ? 'Listening to your recording, and writing.' : 'Claude is writing it. Code then checks that every fact is still there.';
    const measured = had ? analyse(had, text, me) : null; if (measured) measured.catch(() => {});
    const reply = await reword(text, atRisk); if (me !== turn) return;
    if (reply.error || !reply.act) { sorry(reply); return; }
    now = { text, reply, facts: reply.facts, had: !!had }; finish();
    if (!measured) return;
    status.textContent = 'Now listening to your recording through hearing loss.'; room.classList.add('working');
    try { const got = await measured; if (me !== turn) return; now.before = side(got, 'said', text); mark(text, now.before.lost); status.textContent = ''; scores(); }
    catch (e) { if (me === turn) { status.textContent = ''; now.had = false; scores(); if (e?.name !== 'AbortError') oops.textContent = e?.message || 'The speech model stopped. Your script and sign are ready all the same.'; } }
    finally { if (me === turn) room.classList.remove('working'); }
  }
  function sorry(r) {
    step('sorry', r.error ? 'No clearer version this time.' : 'Nothing to act on here.'); status.textContent = '';
    oops.textContent = r.error ? [r.message, ...(r.reasons ?? [])].join(' ') : 'This announcement asks people to do nothing, so there is no script or sign to make. If there is an instruction, add it.'; h.focus({ preventScroll: true });
  }
  /** A real announcement, with the reply and the listens that were saved when we ran it. */
  function open(x) {
    turn++; job?.cancel(); sound = null; label(); oops.textContent = status.textContent = ''; box.value = x.text; mark(x.text);
    now = { text: x.text, example: x, reply: x.reply, facts: x.reply.facts, before: { ...x.before, file: `/announce/${x.id}-before.mp3` }, after: { ...x.after, file: `/announce/${x.id}-after.mp3` } }; finish();
  }
  function finish() {
    step('done', 'Say this instead.'); room.toggleAttribute('data-own', !now.example); status.textContent = ''; const r = now.reply; script.value = lines(r.script); sign.value = lines(r.sign || now.text); now.full = sign.value;
    signNote.textContent = r.sign ? '' : 'The short sign did not keep every fact, so this is your full wording. Change it if you like.'; now.script = script.value;
    const list = now.facts.map((f) => el('tr', {}, el('td', { textContent: f.said }), el('td', { textContent: f.now })));
    facts.open = false; facts.replaceChildren(el('summary', { textContent: `Every fact, side by side (${list.length})` }), el('table', {}, el('thead', {}, el('tr', {}, el('th', { scope: 'col', textContent: 'You wrote' }), el('th', { scope: 'col', textContent: 'The script says' }))), el('tbody', {}, ...list)));
    if (now.example) facts.append(now.example.source ? el('p', { className: 'from' }, 'Your wording here is a real announcement, from ', el('a', { href: now.example.source.url, textContent: now.example.source.title }), '.') : el('p', { className: 'from', textContent: 'We wrote this announcement ourselves.' }));
    review(); scores(); room.querySelector('.stage').scrollTop = 0; h.focus({ preventScroll: true }); requestAnimationFrame(grow);
  }
  /** Runs again on every change to the script or the sign. */
  function review() {
    const out = script.value.trim(), short = sign.value.trim(), bad = out ? [...lostFacts(now.text, out), ...orderedNow(now.text, out).map((x) => ({ say: `“${x}” would sound like an order to everyone now.` })), ...(promised(now.text, out) ? [{ say: 'A plan would become a promise.' }] : [])] : [], off = short ? [...lostFacts(now.text, short, { onSign: true }), ...(unconditional(now.text, short).length ? [{ say: 'The sign leaves out when, or for whom, it applies.' }] : []), ...unnamed(now.text, short).map((w) => ({ say: `“${w}” is not on the sign.` })), ...(promised(now.text, short) ? [{ say: 'A plan would become a promise.' }] : [])] : [], other = out === now.script ? saidDifferently(now.facts) : [];
    flags.replaceChildren(...(!out ? [el('p', { textContent: 'The script is empty. There is nothing to read out.' })] : bad.length ? bad.map((x) => el('p', { textContent: `Check: ${x.say}` })) : [el('p', { className: 'fine', textContent: 'Checked against your wording: numbers, times, names, places, conditions and every “do not”. Read it through before you announce it.' })]));
    changed.replaceChildren(...(other.length ? ['Put in other words: ', ...other.slice(0, 3).flatMap((f, i) => [i ? '; ' : '', `“${f.said.replace(/[.,]$/, '')}” is now “${f.now.replace(/[.,]$/, '')}”`]), '.'] : []));
    if (!short) signNote.textContent = 'The sign is empty. There is nothing to show.'; else if (now.reply.sign || sign.value !== now.full) signNote.textContent = off.map((x) => `Check: ${x.say}`).join(' ');
    show.disabled = !short; print.disabled = !short || !out; copy.disabled = !out;
    if (now.after && out !== now.script) { now.after = null; scores(); }
  }
  script.oninput = sign.oninput = () => { review(); if (!score.hidden) scores(); grow(); }; box.oninput = () => { oops.textContent = ''; if (box.value.length >= box.maxLength) note.textContent = FULL; else if (note.textContent === FULL) note.textContent = ''; if (sound && note.textContent !== FULL) note.textContent = 'Keep these the words you said, so that they can be compared with your recording.'; grow(); };

  // Before and after, through the same hearing loss.
  const side = (got, key, text) => { const words = splitWords(text), lost = got.result.words.map((w) => w.before.lost); return { lost, facts: factsCaught(now.facts, key, words, missed(words, lost, got.result.words.map((w) => w.before.heardAs))), sound: got.audio.before }; };
  function scores() {
    const a = now.before, b = now.after, n = now.facts.length; score.hidden = !a && !!now.had; if (score.hidden) return;
    const count = (s) => (Array.isArray(s.facts) ? s.facts.filter(Boolean).length : s.facts);
    const col = (s, title, id) => { const play1 = button(id, 'second hear', 'Listen', () => hear(s, play1)); play1.setAttribute('aria-label', `Listen to ${title.toLowerCase()}, through hearing loss`);
      return el('div', { className: 'side' }, el('p', { className: 'big-count' }, el('b', { textContent: count(s) }), ` of ${n}`), el('p', { textContent: title }), play1); };
    const short = sign.value.trim(), written = el('div', { className: 'side' }, el('p', { className: 'big-count' }, el('b', { textContent: now.facts.filter((f) => onSign(f, short)).length }), ` of ${n}`), el('p', { textContent: 'On the sign' }));
    // Typed words have no sound yet: the first recording is of them, the second of the clearer script.
    const ask = (id, kind, text) => { const on = recorder?.kind === kind, x = button(id, 'second', on ? 'Stop recording' : text, () => record(kind)); x.classList.toggle('on', on); return x; }, next = a && ask('say-again', 'now', 'Record the clearer script'), first = !a && ask('say-first', 'said', 'Record your wording');
    // The visitor's own words stay when the new ones are heard no better.
    const kept = b && count(b) <= count(a) ? el('div', { className: 'keep' }, el('p', { textContent: `${count(b) < count(a) ? 'The clearer script was heard less well here.' : 'The clearer script was heard no better here.'}${now.facts.every((f) => onSign(f, short)) ? ' The sign carries all of it.' : ''}` }), script.value === lines(now.text) ? '' : button('keep', 'second', now.example ? 'Keep the first wording' : 'Keep my wording', keep)) : '';
    score.replaceChildren(el('h3', { textContent: a ? 'Facts that got through' : 'Does more get through?' }), el('div', { className: a ? 'sides' : 'sides first' }, a ? col(a, now.example ? 'As it was written' : 'As you said it', 'hear-before') : el('div', { className: 'side wait' }, el('p', { textContent: 'Read your own wording aloud, then the script' }), first), !a ? '' : b ? col(b, 'The clearer script', 'hear-after') : el('div', { className: 'side wait' }, el('p', { textContent: 'Read it aloud, and compare' }), next), written),
      kept, now.example ? el('p', { className: 'whole', textContent: WHOLE }) : '', el('p', { className: 'basis', textContent: now.example ? now.example.how : !a ? 'The page plays each recording through simulated hearing loss and counts the facts a speech model still catches. Your recordings stay on your device.' : 'A speech model listened to each recording once, through the same simulated hearing loss and the same busy place. Your recordings stay on your device.' }));
  }
  function keep() { const { after } = now; script.value = lines(now.text); now.script = script.value; review(); now.after = after; scores(); grow(); script.focus(); }
  async function hear(s, b) {
    const on = b.classList.contains('on'); stop(); for (const x of score.querySelectorAll('.hear')) { x.classList.remove('on'); x.textContent = 'Listen'; } if (on) return;
    wake(); b.classList.add('on'); b.textContent = 'Stop'; let ok = true;
    try { s.buffer ??= await toBuffer(s.sound ?? s.file); if (b.classList.contains('on')) ok = await play(s.buffer, { key: b.id }); } catch { oops.textContent = 'The sound did not load. Check your connection and press again.'; }
    if (ok === null) oops.textContent = 'Your browser needs one more press before it plays sound.'; if (ok !== false) { b.classList.remove('on'); b.textContent = 'Listen'; }
  }

  // The microphone. The first recording gives the words; the second is compared with the script that was read.
  const tell = (s) => { status.textContent = (STAGES[s.stage] ?? 'Working') + (s.total ? `, ${(s.loaded / 1e6).toFixed(0)} of ${(s.total / 1e6).toFixed(0)} MB` : '') + '.'; };
  async function analyse(samples, transcript, me) { job = startAnalysis(samples, { hearing: 'quarter70s', room: 'busy', transcript }, (s) => { if (me === turn) tell(s); }); try { return await job.done; } finally { if (me === turn) job = null; } }
  async function record(kind) {
    const second = !!kind;
    if (recorder) { recorder.stop(); return; } oops.textContent = ''; stop(); job?.cancel(); job = null; const me = ++turn;
    let stream; try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }); }
    catch { oops.textContent = 'The microphone is not available. Allow it in the browser, or type the announcement.'; return; }
    if (me !== turn) { stream.getTracks().forEach((t) => t.stop()); return; }
    const parts = [], r = recorder = Object.assign(new MediaRecorder(stream), { kind }), t0 = Date.now(); r.ondataavailable = (e) => parts.push(e.data); hold(true);
    const paint = () => { label(); if (second) scores(); room.classList.toggle('recording', !!recorder); };
    const clock = setInterval(() => { const s = (Date.now() - t0) / 1000; status.textContent = `Recording, ${s.toFixed(0)} of ${SECONDS} seconds.`; if (s >= SECONDS - .5 && recorder === r) r.stop(); }, 250);
    r.onstop = async () => {
      clearInterval(clock); stream.getTracks().forEach((t) => t.stop()); recorder = null; hold(false); paint(); status.textContent = ''; if (me !== turn) return;
      try {
        const samples = await decode(new Blob(parts, { type: r.mimeType }), SECONDS); if (me !== turn) return;
        if (kind === 'said') { const got = await analyse(samples, now.text, me); if (me !== turn) return; now.before = side(got, 'said', now.text); mark(now.text, now.before.lost); status.textContent = ''; scores(); return; }
        if (second) { const text = script.value.trim(), got = await analyse(samples, text, me); if (me !== turn) return; now.script = text; now.after = side(got, 'now', text); status.textContent = (got.result.notes ?? []).some((x) => /do not seem to match/.test(x)) ? 'The recording does not seem to match the script, so these counts may be wrong.' : ''; scores(); return; }
        room.classList.add('working'); go.disabled = true; job = startTranscribe(samples, (s) => { if (me === turn) tell(s); }); const got = await job.done; if (me !== turn) return;
        sound = samples; box.value = got.text; note.textContent = got.text ? 'A speech model wrote this, and it makes mistakes. Correct every number, name and “not”.' : 'The speech model could not make out the words. Type what you said.'; label(); grow(); box.focus();
      } catch (e) { if (me === turn && e?.name !== 'AbortError') oops.textContent = e?.message || 'The speech model stopped. Try again.'; }
      finally { if (me === turn) { job = null; if (!second) status.textContent = ''; } room.classList.remove('working'); go.disabled = false; }
    };
    r.start(); paint();
  }

  // What the visitor leaves with.
  async function copyScript() { try { await navigator.clipboard.writeText(script.value.trim()); copy.textContent = 'Copied'; } catch { script.focus(); script.select(); copy.textContent = 'Selected'; } setTimeout(() => { copy.textContent = 'Copy script'; }, 2000); }
  const enamel = (text) => el('div', { className: 'enamel' }, el('i'), el('i'), el('i'), el('i'), el('p', {}, ...sentences(text).map((s) => el('span', { textContent: s.replace(/ (?=\d)/g, '\u00a0') })))); // "stand 4" stays on one line
  const poster = () => {
    const text = sign.value.trim(); if (!text) return; const wall = el('dialog', { id: 'poster', ariaLabel: 'The sign' }), face = enamel(text), shut = button('put-away', 'second', 'Close', () => wall.close());
    wall.append(face, shut); document.body.append(wall); wall.showModal(); shut.focus({ preventScroll: true }); let lock; navigator.wakeLock?.request('screen').then((l) => { lock = l; if (!wall.open) l.release(); }).catch(() => {});
    const p = face.querySelector('p'), fit = () => { const wide = face.clientWidth - 2 * parseFloat(getComputedStyle(face).paddingLeft), tall = innerHeight - 170; let lo = 20, hi = 260; while (hi - lo > 1) { const m = (lo + hi) / 2; p.style.fontSize = m + 'px'; p.scrollHeight <= tall && p.scrollWidth <= wide + 1 ? (lo = m) : (hi = m); } p.style.fontSize = lo + 'px'; };
    fit(); addEventListener('resize', fit); wall.addEventListener('close', () => { removeEventListener('resize', fit); lock?.release(); wall.remove(); show.focus({ preventScroll: true }); });
  };
  // The largest type, in points, that keeps a text on one sheet of A4 or Letter, whatever its length: a sign cut in two could lose its last line.
  const fitted = (list, max, wide, tall, lead, gap = 0) => { let pt = max; const high = () => list.reduce((h, t) => h + Math.ceil(t.length * 1.12 / Math.floor(wide / (pt * .54))) * pt * lead + gap * pt, 0); while (pt > 10 && high() > tall) pt--; return `${pt}pt`; };
  // A long sign is two sheets, cut between two sentences, so that both can be read from across a room.
  const sheets = (list) => {
    const size = (l) => parseFloat(fitted(l, 58, 440, 590, 1.12, .4)), all = size(list); if (all >= 40 || list.length < 2) return [[list, all]];
    const cuts = list.slice(1).map((_, i) => [list.slice(0, i + 1), list.slice(i + 1)]).map((c) => [c, Math.min(...c.map(size))]).sort((a, b) => b[1] - a[1])[0]; return cuts[0].map((l) => [l, cuts[1]]);
  };
  function paper() {
    const faces = sheets(sentences(sign.value)).map(([l, pt], i, k) => { const face = enamel(l.join(' ')); face.querySelector('p').style.fontSize = `${pt}pt`; if (k.length > 1) face.append(el('small', { textContent: `Sign ${i + 1} of ${k.length}` })); return el('section', {}, face); });
    const sheet = el('div', { id: 'paper' }, ...faces, el('section', { className: 'read-out' }, el('h1', { textContent: 'Read this out' }), ...script.value.trim().split(/(?<=[.!?])\s+/).map((s) => el('p', { textContent: s }))));
    for (const p of sheet.querySelectorAll('.read-out p')) p.style.fontSize = fitted(sentences(script.value), 26, 500, 590, 1.35, .6);
    document.body.append(sheet); const done = () => { removeEventListener('afterprint', done); sheet.remove(); }; addEventListener('afterprint', done); window.print();
  }

  room.addEventListener('enter', () => { if (!now) start(); requestAnimationFrame(grow); });
  room.addEventListener('close', () => { if (recorder || job) cancel(); stop(); });
  addEventListener('resize', () => { if (room.open) grow(); }); document.fonts?.ready.then(grow);
}
