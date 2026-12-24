// Timing, what is sent over the network, keyboard focus and the result page for the visitor's own file.
import { fileURLToPath } from 'node:url';
import { launch, open, shot, state, log, wait, text, openLift, CLIPS } from './lib.mjs';
const D = CLIPS;
const SAMPLES = fileURLToPath(new URL('../../public/samples/', import.meta.url));
const b = await launch();
const sent = [];
const p = await open(b, { before: async p => { await p.addInitScript(() => { const W = Worker; window.Worker = class extends W { constructor(...a) { super(...a); this.addEventListener('message', e => { if (e.data.type === 'done') window.__timing = e.data.result.timing; }); } }; }); p.on('request', r => { if (r.method() !== 'GET') sent.push(`${r.method()} ${r.url()} ${(r.postData() || '').slice(0, 300)}`); }); } }); await wait(p, 1500);
let loads = 0; p.on('load', () => loads++);
const go = async (name, file) => {
  await p.setInputFiles('#file', file); await p.waitForFunction(() => !document.querySelector('#go').disabled);
  const n = loads, t = Date.now(); await p.focus('#go'); await p.keyboard.press('Enter');
  await p.waitForFunction(() => !document.querySelector('#work').hidden); await wait(p, 100);
  const f = (await state(p)).focus;
  await p.waitForFunction(() => document.querySelector('#work').hidden, null, { timeout: 240000, polling: 50 });
  const s = ((Date.now() - t) / 1000).toFixed(1); await wait(p, 600);
  log(name, s + ' s', loads === n ? '' : 'INVALID, page reloaded', '| error:', await text(p, '#own-error'), '| focus while working', f, 'after', (await state(p)).focus);
};
await go('first run, models not yet fetched', D + 'ten.wav');
await go('second run', D + 'ten.wav');
await go('third run', D + 'ten.wav');
await shot(p, 'own-1-ready'); log('who:', await text(p, '#who'), '| announcement marked as chosen:', await p.$$eval('#picker [aria-pressed=true]', x => x.length));
const result = async name => {
  await p.click('#read-gaps');
  await p.waitForFunction(() => ['act', 'reveal'].some(i => !document.getElementById(i).hidden), null, { timeout: 40000 }); await wait(p, 600);
  await shot(p, name + '-ask'); log('gaps:', await text(p, '#gaps')); let s = await state(p); log('asked:', s.shown.includes('#act') ? [s.act, ...s.choices] : 'no question');
  if (await p.isVisible('#give-up')) { await p.click('#give-up'); await wait(p, 800); }
  await openLift(p); await p.click('#do-lift'); await wait(p, 1500); s = await state(p); log(s.reveal, '|', s.sub, '|', s.note, '|', s.verdict, '|', s.shown.includes('#sign-wrap') ? s.sign : 'no sign', '| many:', await text(p, '#many')); log(await text(p, '#second'), await text(p, '#lift-notes')); await shot(p, name + '-full', true);
};
log('page isolated, cores:', await p.evaluate(() => [crossOriginIsolated, navigator.hardwareConcurrency]), 'worker timing, last run:', JSON.stringify(await p.evaluate(() => window.__timing)));
await result('own-2-ten');
for (const id of ['evacuate-stairs', 'ferry-lifejackets']) {
  await p.fill('#typed', await p.evaluate(i => fetch(`/samples/${i}/result.json`).then(r => r.json()).then(r => r.transcript), id));
  await go('\nthe published ' + id + ', words typed', `${SAMPLES}${id}/original.wav`); await result('own-3-' + id);
}
await p.fill('#typed', 'Something else entirely that nobody said in this clip'); await go('\nwrong words typed', D + 'clip.wav'); await result('own-4-wrongwords');
await p.fill('#typed', ''); await go('\nsilent', D + 'silent.wav');
log('sent:\n' + sent.join('\n')); log('problems', p.problems);
await b.close();
