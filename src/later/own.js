// "Your own", from recording to result. The work is done in src/ui/own.js, by the same ids; this file gives it a place,
// shows one step at a time, and uses the lights on the water for the seconds recorded and the megabytes fetched.
import { el, frame, leave, still } from './index.js';

const LAMPS = 10, HEAD = { start: 'Bring your own announcement.', record: 'Recording.', ready: 'Whose hearing, and where?', work: 'Working on it, on your device.', confirm: 'Is this exactly what it says?' };
const choice = (name, value, text, on) => el('label', { className: 'pick' }, el('input', { type: 'radio', name, value, checked: !!on }), el('span', { textContent: text }));

export function mountOwnRoom(app) {
  const form = el('form', { id: 'own-form' }); form.innerHTML = `
<div class="ways">
  <button id="record" type="button" class="main big record"><span class="glyph" aria-hidden="true"></span><span class="label">Record</span></button>
  <label class="second file"><span>Choose a sound file</span><input id="file" type="file" accept="audio/*,video/mp4,video/webm"></label>
</div>`;
  const settings = el('div', { className: 'settings' },
    el('fieldset', {}, el('legend', { textContent: 'Hearing' }), choice('hearing', 'typical60s', 'Typical for the 60s'), choice('hearing', 'typical70s', 'Typical for 70 and over'), choice('hearing', 'quarter70s', 'Worse than three in four people over 70', true)),
    el('fieldset', {}, el('legend', { textContent: 'Place' }), choice('room', 'quiet', 'Quiet'), choice('room', 'busy', 'Busy', true), choice('room', 'packed', 'Packed, noise as loud as the voice')));
  form.append(el('p', { id: 'own-have', role: 'status' }), settings, el('div', { className: 'act' }, el('button', { id: 'go', className: 'main', type: 'submit', disabled: true, textContent: 'Read my recording' }), el('button', { id: 'cancel', className: 'second', type: 'button', hidden: true, textContent: 'Stop' })));
  const work = el('div', { id: 'work', hidden: true }); work.innerHTML = '<p id="work-text"></p><progress id="work-bar" max="1" aria-label="Progress"></progress>';
  const confirm = el('form', { id: 'confirm', hidden: true }); confirm.innerHTML = `<h3 id="confirm-h" class="sr" tabindex="-1">Is this exactly what it says?</h3><p id="confirm-note"></p>
<div class="slip"><textarea id="typed" rows="3" maxlength="600" spellcheck="false" aria-labelledby="confirm-h"></textarea></div><button id="confirmed" class="main" type="submit">Yes, these are the words</button>`;
  const error = el('p', { id: 'own-error', className: 'error' }), stopped = el('p', { id: 'own-stopped' }); error.setAttribute('role', 'alert'); stopped.setAttribute('role', 'status');
  const privacy = el('p', { className: 'privacy', textContent: 'Up to 20 seconds. The recording stays on your device: the speech model runs in this page. The first time, that takes a download of about 90 MB. Once you have confirmed the wording, the words are sent to Claude Haiku to write the question. The sound is not.' });
  const room = frame('own', HEAD.start, [form, work, confirm, stopped, error, privacy, el('div', { id: 'picker', hidden: true })]), $ = id => room.querySelector('#' + id), h = room.querySelector('h2');

  let step = '', lit = -1;
  const lamps = share => { const n = Math.round(share * LAMPS); if (n === lit) return; for (let i = 0; i < LAMPS; i++) if ((i < n) !== (i < lit)) app.sea.set(i, i < n ? 'up' : 'off', still.matches); lit = n; };
  function light() {
    lit = 0; document.body.classList.add('lamps'); const w = innerWidth, top = innerHeight * (w < 700 ? .17 : .22);
    app.sea.wordless(true, true); app.sea.write(Array.from({ length: LAMPS }, () => 'mm')); app.sea.room({ x: w * .06, y: top, w: w * .88, h: innerHeight * (w < 700 ? .16 : .2) });
  }
  function look() {
    if (!room.open) return;
    const now = !$('work').hidden ? 'work' : $('record').classList.contains('on') ? 'record' : !$('confirm').hidden ? 'confirm' : !$('go').disabled ? 'ready' : 'start';
    if (now !== step) { step = room.dataset.step = now; h.textContent = HEAD[now]; if (now === 'work' || now === 'record') light(); else document.body.classList.remove('lamps'); }
    if (now === 'record') lamps((parseFloat($('own-have').textContent.match(/\d+/)?.[0]) || 0) / 20);
    if (now === 'work') lamps($('work-bar').hasAttribute('value') ? $('work-bar').value : .5);
  }
  new MutationObserver(look).observe(room, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['class', 'hidden', 'disabled', 'value'] });
  room.addEventListener('enter', () => { step = ''; look(); });
  room.addEventListener('close', () => { document.body.classList.remove('lamps'); if ($('record').classList.contains('on')) $('record').click(); $('cancel').hidden || $('cancel').click(); });
  // Drop a file anywhere on the screen.
  room.addEventListener('dragover', e => { e.preventDefault(); room.classList.add('over'); });
  room.addEventListener('dragleave', e => { if (e.target === room || !room.contains(e.relatedTarget)) room.classList.remove('over'); });
  room.addEventListener('drop', e => { e.preventDefault(); room.classList.remove('over'); if (!e.dataTransfer.files[0]) return; $('file').files = e.dataTransfer.files; $('file').dispatchEvent(new Event('change')); });
}
