// "Your own", from recording to result. The work is done in src/ui/own.js, by the same ids; this file gives it a place,
// shows one step at a time, and fills one lamp on the water with the seconds recorded and the megabytes fetched.
import { el, frame } from './index.js';

const HEAD = { start: 'Bring your own announcement.', record: 'Hold it up to the announcement.', ready: 'Whose hearing, and where?', work: 'Listening, on your device.', confirm: 'Is this exactly what it says?' };
const choice = (name, value, text, on) => el('label', { className: 'pick' }, el('input', { type: 'radio', name, value, checked: !!on }), el('span', { textContent: text }));

export function mountOwnRoom(app) {
  const form = el('form', { id: 'own-form' }); form.innerHTML = `
<div class="ways">
  <button id="record" type="button" class="main big record"><span class="glyph" aria-hidden="true"></span><span class="label">Record</span></button>
</div>`;
  const settings = el('div', { className: 'settings' },
    el('fieldset', {}, el('legend', { textContent: 'Hearing' }), choice('hearing', 'typical60s', 'Typical for the 60s'), choice('hearing', 'typical70s', 'Typical for 70 and over'), choice('hearing', 'quarter70s', 'Worse than three in four people over 70', true)),
    el('fieldset', {}, el('legend', { textContent: 'Place' }), choice('room', 'quiet', 'Quiet'), choice('room', 'busy', 'Busy', true), choice('room', 'packed', 'Packed, noise as loud as the voice')));
  form.append(el('p', { id: 'own-have', role: 'status' }), settings);
  // The buttons stand on the rail, outside the forms they send.
  const file = el('label', { className: 'second file' }, el('span', { textContent: 'Choose a sound file' }), el('input', { id: 'file', type: 'file', accept: 'audio/*,video/mp4,video/webm' }));
  const go = el('button', { id: 'go', className: 'main', type: 'submit', disabled: true, textContent: 'Read my recording' }), yes = el('button', { id: 'confirmed', className: 'main', type: 'submit', textContent: 'Yes, these are the words' }), halt = el('button', { id: 'cancel', className: 'second', type: 'button', hidden: true, textContent: 'Stop' });
  go.setAttribute('form', 'own-form'); yes.setAttribute('form', 'confirm');
  const act = el('div', { className: 'row' }, go, yes, halt, file);
  const work = el('div', { id: 'work', hidden: true }); work.innerHTML = '<div class="lamp" aria-hidden="true"></div><p id="work-text"></p><progress id="work-bar" max="1" aria-label="Progress"></progress>';
  const confirm = el('form', { id: 'confirm', hidden: true }); confirm.innerHTML = `<h3 id="confirm-h" class="sr" tabindex="-1">Is this exactly what it says?</h3><p id="confirm-note"></p>
<div class="slip"><textarea id="typed" rows="3" maxlength="600" spellcheck="false" aria-labelledby="confirm-h"></textarea></div>`;
  const error = el('p', { id: 'own-error', className: 'error' }), stopped = el('p', { id: 'own-stopped' }); error.setAttribute('role', 'alert'); stopped.setAttribute('role', 'status');
  const privacy = el('p', { className: 'privacy', textContent: 'Up to 20 seconds. The recording stays on your device: the speech model runs in this page. The first time, that takes a download of about 80 MB. Once you have confirmed the wording, the words are sent to Claude Haiku to write the question. The sound is not.' });
  const room = frame('own', HEAD.start, [form, work, confirm, stopped, error, el('div', { id: 'picker', hidden: true })], [act, privacy], true), $ = id => room.querySelector('#' + id), h = room.querySelector('h2');

  // The lamp brightens with the sound that reaches the microphone.
  const md = navigator.mediaDevices, open = md?.getUserMedia?.bind(md);
  function meter(stream) {
    const ctx = new AudioContext(), ear = ctx.createAnalyser(), buf = new Float32Array(ear.fftSize = 1024); ctx.createMediaStreamSource(stream).connect(ear); let level = 0;
    (function tick() {
      if (!stream.active) { ctx.close(); room.style.removeProperty('--level'); return; }
      ear.getFloatTimeDomainData(buf); let sum = 0; for (const x of buf) sum += x * x;
      level += (Math.min(1, Math.sqrt(sum / buf.length) * 7) - level) * .25; room.style.setProperty('--level', level.toFixed(3)); requestAnimationFrame(tick);
    })();
  }
  $('record').addEventListener('click', () => { if (!open) return; md.getUserMedia = async want => { md.getUserMedia = open; const s = await open(want); try { meter(s); } catch {} return s; }; }, true);
  // The lamp fills as the seconds or the megabytes go by. With nothing to count it breathes.
  let step = '';
  const fill = share => { room.style.setProperty('--p', share ?? 0); if (room.classList.contains('breathe') !== (share == null)) room.classList.toggle('breathe'); };
  function look() {
    if (!room.open) return;
    const now = !$('work').hidden ? 'work' : $('record').classList.contains('on') ? 'record' : !$('confirm').hidden ? 'confirm' : !$('go').disabled ? 'ready' : 'start';
    if (now !== step) { step = room.dataset.step = now; h.textContent = HEAD[now];
      const rec = $('record'), had = document.activeElement === rec, small = now === 'ready'; rec.className = `${small ? 'second' : 'main big'} record${rec.classList.contains('on') ? ' on' : ''}`;
      if (small !== (rec.parentNode === act)) { small ? act.insertBefore(rec, file) : room.querySelector('.ways').append(rec); if (had) rec.focus(); } }
    if (now === 'record') fill((parseFloat($('own-have').textContent.match(/\d+/)?.[0]) || 0) / 20);
    if (now === 'work') fill($('work-bar').hasAttribute('value') ? $('work-bar').value : null);
    if (now === 'start' || now === 'ready' || now === 'confirm') fill(0);
  }
  new MutationObserver(look).observe(room, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['class', 'hidden', 'disabled', 'value'] });
  room.addEventListener('enter', () => { step = ''; look(); });
  room.addEventListener('close', () => { if ($('record').classList.contains('on')) $('record').click(); $('cancel').hidden || $('cancel').click(); });
  // Drop a file anywhere on the screen.
  room.addEventListener('dragover', e => { e.preventDefault(); room.classList.add('over'); });
  room.addEventListener('dragleave', e => { if (e.target === room || !room.contains(e.relatedTarget)) room.classList.remove('over'); });
  room.addEventListener('drop', e => { e.preventDefault(); room.classList.remove('over'); if (!e.dataTransfer.files[0]) return; $('file').files = e.dataTransfer.files; $('file').dispatchEvent(new Event('change')); });
}
