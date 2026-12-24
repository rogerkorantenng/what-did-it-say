import { stop as silence } from './player.js';
import { decode, startAnalysis, startTranscribe } from './live.js';
const $ = id => document.getElementById(id);
const STAGES = { loading: 'Fetching the speech models', listening: 'Listening' };

export function mountOwn(show) {
  let samples = null, rec = null, job = null;
  const fail = m => { $('own-error').textContent = m || ''; };
  const take = async (blob, name) => {
    fail(); samples = null; $('go').disabled = true; $('confirm').hidden = true;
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
      silence(); samples = null; $('go').disabled = true; $('confirm').hidden = true;
      rec.start(); recLabel('Stop recording'); $('record').classList.add('on');
    } catch { rec = null; fail('The microphone is not available. Allow it in the browser, or choose a sound file.'); }
  };
  $('cancel').onclick = () => job?.cancel();

  // Runs one step in the worker, with its progress on the page. Gives undefined if it failed or was stopped.
  async function run(start, from) {
    fail(); $('own-stopped').textContent = '';
    $('work').hidden = false; $('cancel').hidden = false; $('cancel').focus(); $('go').disabled = $('confirmed').disabled = true;
    const bar = $('work-bar'); bar.removeAttribute('value'); $('work-text').textContent = 'Starting';
    const mb = b => (b / 1e6).toFixed(0);
    let ok = false;
    try {
      job = start(s => {
        $('work-text').textContent = s.retrying ? `The connection dropped at ${mb(s.loaded)} of ${mb(s.total)} MB. Trying again from there.`
          : (STAGES[s.stage] || 'Working') + (s.total ? `, ${mb(s.loaded)} of ${mb(s.total)} MB` : '');
        if (s.total) bar.value = s.loaded / s.total; else bar.removeAttribute('value');
      });
      const got = await job.done; ok = true; return got;
    } catch (err) { if (err?.name === 'AbortError') $('own-stopped').textContent = 'Stopped.'; else fail(err?.message || 'The speech model stopped. Try a shorter clip.'); }
    finally { job = null; $('work').hidden = $('cancel').hidden = true; $('go').disabled = !samples; $('confirmed').disabled = false; if (!ok) from.focus(); }
  }

  $('own-form').onsubmit = async e => {
    e.preventDefault(); if (!samples || job) return;
    $('confirm').hidden = true;
    const heard = await run(tell => startTranscribe(samples, tell), $('go'));
    if (!heard) return;
    $('typed').value = heard.text;
    $('confirm-note').textContent = heard.text ? 'A speech model wrote this from your clear recording, and it makes mistakes. Check every number, name and “not”, and correct anything that is wrong.'
      : 'The speech model could not make out the words. Type exactly what the recording says.';
    $('confirm').hidden = false; $('confirm-h').focus();
  };
  // Nothing is judged, and no question or sign is written, until a person has confirmed the words.
  $('confirm').onsubmit = async e => {
    e.preventDefault(); if (!samples || job) return;
    const transcript = $('typed').value.trim();
    if (!transcript) { fail('Type what the recording says first.'); $('typed').focus(); return; }
    const f = new FormData($('own-form'));
    const got = await run(tell => startAnalysis(samples, { hearing: f.get('hearing'), room: f.get('room'), transcript }, tell), $('confirmed'));
    if (!got) return;
    await Promise.race([show({ id: 'own', where: 'This is your own announcement.', result: got.result, audio: got.audio }), new Promise(r => setTimeout(r, 300))]);
    $('listen').scrollIntoView(); $('play-before').focus({ preventScroll: true });
  };
}
