import { decode, startAnalysis } from './live.js';
const $ = id => document.getElementById(id);
const STAGES = { loading: 'Fetching the speech models', listening: 'Listening', lifting: 'Lifting the treble', checking: 'Asking the second model' };

export function mountOwn(show) {
  let samples = null, rec = null, job = null;
  const fail = m => { $('own-error').textContent = m || ''; };
  const take = async (blob, name) => {
    fail(); samples = null; $('go').disabled = true;
    try {
      samples = await decode(blob);
      $('own-have').textContent = `${name}, ${(samples.length / 16000).toFixed(1)} seconds. Ready.`;
      $('go').disabled = false;
    } catch (e) { $('own-have').textContent = ''; fail(e.message || 'That file could not be read as sound. Try an mp3, wav or m4a.'); }
  };
  $('file').onchange = e => { const f = e.target.files[0]; if (f) take(f, f.name); };
  const recLabel = t => { $('record').querySelector('.label').textContent = t; };
  $('record').onclick = async () => {
    if (rec) { rec.stop(); return; }
    fail();
    try {
      // Phone-call processing would change the very sounds being tested, so ask for it to be off.
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
      const parts = []; rec = new MediaRecorder(stream);
      rec.ondataavailable = e => parts.push(e.data);
      const t0 = Date.now(), clock = setInterval(() => { const s = (Date.now() - t0) / 1000; $('own-have').textContent = `Recording, ${s.toFixed(0)} of 20 seconds`; if (s >= 19.5) rec?.stop(); }, 250);
      rec.onstop = () => { clearInterval(clock); stream.getTracks().forEach(t => t.stop()); const type = rec.mimeType; rec = null; recLabel('Record again'); $('record').classList.remove('on'); take(new Blob(parts, { type }), 'Your recording'); };
      rec.start(); recLabel('Stop recording'); $('record').classList.add('on');
    } catch { rec = null; fail('The microphone is not available. Allow it in the browser, or choose a sound file.'); }
  };
  $('cancel').onclick = () => job?.cancel();
  $('own-form').onsubmit = async e => {
    e.preventDefault(); if (!samples || job) return;
    fail();
    const f = new FormData(e.target);
    $('work').hidden = false; $('cancel').hidden = false; $('go').disabled = true;
    const bar = $('work-bar'); bar.removeAttribute('value'); $('work-text').textContent = 'Starting';
    try {
      job = startAnalysis(samples, { hearing: f.get('hearing'), room: f.get('room'), transcript: $('typed').value.trim() || undefined }, s => {
        $('work-text').textContent = (STAGES[s.stage] || 'Working') + (s.total ? `, ${(s.loaded / 1e6).toFixed(0)} of ${(s.total / 1e6).toFixed(0)} MB` : '');
        if (s.total) bar.value = s.loaded / s.total; else bar.removeAttribute('value');
      });
      const { result, audio } = await job.done;
      await Promise.race([show({ id: 'own', where: 'This is your own announcement.', result, audio }), new Promise(r => setTimeout(r, 300))]);
      $('listen').scrollIntoView(); $('play-before').focus({ preventScroll: true });
    } catch (err) { fail(err?.name === 'AbortError' ? 'Stopped.' : err?.message || 'The speech model stopped. Try a shorter clip.'); }
    job = null; $('work').hidden = true; $('cancel').hidden = true; $('go').disabled = !samples;
  };
}
