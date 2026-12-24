// The visitor's own recording: files of every kind, recording, refusal, stopping, running twice, and timing.
// Run make-clips.sh first. node own.mjs [name of one part]
import { launch, open, shot, state, log, wait, text, openLift } from './lib.mjs';
const D = process.env.HOME + '/.cache/hearing/clips-test/';
const only = process.argv[2];
const own = p => p.evaluate(() => ({ have: document.querySelector('#own-have').textContent, err: document.querySelector('#own-error').textContent, go: !document.querySelector('#go').disabled, work: document.querySelector('#work').hidden ? null : document.querySelector('#work-text').textContent, cancel: !document.querySelector('#cancel').hidden }));
const finished = (p, ms) => p.waitForFunction(() => document.querySelector('#work').hidden, null, { timeout: ms, polling: 50 });
let b = await launch(['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', `--use-file-for-fake-audio-capture=${D}clip.wav`]);
const run = async (name, f) => { if (only && only !== name) return; try { log('\n== ' + name); await f(); } catch (e) { log('FAILED', name, e.message.split('\n')[0]); } };
const pick = async (p, f) => { await p.setInputFiles('#file', D + f); await wait(p, 1500); return own(p); };

await run('decode', async () => {
  const p = await open(b);
  for (const f of ['clip.wav', 'clip.mp3', 'ten.wav', 'one.wav', 'long.wav', 'silent.wav', 'noise.wav', 'notsound.mp3', 'empty.wav']) log(f, JSON.stringify(await pick(p, f)));
  await pick(p, 'clip.wav'); log('bad file after good one', JSON.stringify(await pick(p, 'notsound.mp3'))); await shot(p, 'own-bad');
});
const go = async (p, name) => {
  const t = Date.now(), seen = []; await p.click('#go'); await wait(p, 60);
  const watch = setInterval(async () => { const w = await own(p).catch(() => null); if (w?.work && seen.at(-1)?.[1] !== w.work.replace(/[\d,. ]+of.*/, '')) seen.push([((Date.now() - t) / 1000).toFixed(1), w.work.replace(/[\d,. ]+of.*/, '')]); }, 200);
  try { await finished(p, 240000); } finally { clearInterval(watch); }
  log(name, ((Date.now() - t) / 1000).toFixed(1) + ' s', JSON.stringify(seen)); log(JSON.stringify(await own(p))); await wait(p, 700); log(JSON.stringify(await state(p)));
};
await run('timing', async () => {
  const p = await open(b); await pick(p, 'ten.wav'); await go(p, 'first run, 10 s clip'); await shot(p, 'own-result');
  await go(p, 'second run, same page'); await p.reload(); await wait(p, 1500); await pick(p, 'ten.wav'); await go(p, 'after reload');
  log('text', await text(p, '#who')); await p.click('#read-gaps'); await wait(p, 1500); log('gaps', await text(p, '#gaps')); log(JSON.stringify(await state(p)));
  if (await p.isVisible('#give-up')) await p.click('#give-up'); await wait(p, 800); await openLift(p); await p.click('#do-lift'); await wait(p, 1500); await shot(p, 'own-full', true); log(JSON.stringify(await state(p)));
  log('problems', p.problems);
});
await run('odd', async () => {
  const p = await open(b);
  for (const f of ['silent.wav', 'noise.wav', 'one.wav', 'clip.mp3']) { const o = await pick(p, f); if (o.go) await go(p, f); else log(f, 'cannot start', JSON.stringify(o)); await shot(p, 'own-' + f.split('.')[0]); }
  log('problems', p.problems);
});
await run('stop', async () => {
  const p = await open(b); await pick(p, 'clip.wav'); await p.click('#go'); await wait(p, 700); log('running', JSON.stringify(await own(p))); await shot(p, 'own-running');
  await p.click('#cancel'); await wait(p, 700); log('stopped', JSON.stringify(await own(p))); await go(p, 'again after stopping');
});
await run('record', async () => {
  const p = await open(b); await p.click('#record'); await wait(p, 5000); log('recording', JSON.stringify(await own(p)), await text(p, '#record')); await shot(p, 'own-recording');
  await p.click('#record'); await wait(p, 1500); log('stopped', JSON.stringify(await own(p)), await text(p, '#record')); if ((await own(p)).go) await go(p, 'recorded clip');
  await p.click('#record'); await wait(p, 22000); log('left running', JSON.stringify(await own(p)), await text(p, '#record'));
  await p.click('#record'); await wait(p, 800); await p.click('#play-before'); await wait(p, 1000); log('play while recording', JSON.stringify(await own(p)), (await state(p)).sound);
});
await b.close();
if (!only || only === 'refuse') {
  b = await launch(); // no device and no permission
  const p = await open(b); await p.click('#record'); await wait(p, 1000); log('\n== refuse', JSON.stringify(await own(p))); await shot(p, 'own-refused'); await b.close();
}
