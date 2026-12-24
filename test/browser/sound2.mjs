// What the page sends to the speakers for the two boards and for single words: level and peak, hearing loss against young hearing.
import fs from 'node:fs';
import { launch, open, log, wait, OUT, CLIPS } from './lib.mjs';
fs.mkdirSync(OUT + 'captured', { recursive: true });
const b = await launch();
const tap = p => p.addInitScript(() => {
  const orig = AudioNode.prototype.connect; window.__got = []; let sink;
  AudioNode.prototype.connect = function (to, ...r) {
    if (to instanceof AudioDestinationNode && this.context instanceof AudioContext) { if (!sink) { sink = this.context.createScriptProcessor(4096, 1, 1); sink.onaudioprocess = e => window.__got.push(new Float32Array(e.inputBuffer.getChannelData(0))); orig.call(sink, to); } orig.call(this, sink); }
    return orig.call(this, to, ...r);
  };
});
const level = async (p, save) => {
  const r = await p.evaluate(() => { const a = window.__got.flatMap(x => [...x]); window.__got = []; const nz = a.filter(v => v); return { rms: 10 * Math.log10(nz.reduce((s, v) => s + v * v, 0) / nz.length), peak: 20 * Math.log10(nz.reduce((k, v) => Math.max(k, Math.abs(v)), 0)), rate: new AudioContext().sampleRate, a }; });
  const { a, ...rest } = r; if (save) { fs.writeFileSync(OUT + 'captured/' + save + '.f32', Buffer.from(new Float32Array(a).buffer)); fs.writeFileSync(OUT + 'captured/rate', String(r.rate)); }
  return rest;
};
const p = await open(b, { before: tap });
const quiet = st => p.waitForFunction(i => !/^(Playing|Loading)/.test(document.getElementById(i).textContent), st, { timeout: 25000 });
const hear = async (name, sel, st) => { await level(p); await sel.click(); await wait(p, 350); await quiet(st); await wait(p, 250); const r = await level(p, name); log(name, 'rms', r.rms.toFixed(1), 'peak', r.peak.toFixed(1)); };
const all = async id => {
  await hear(id + '-listen', p.locator('#play-before'), 'sound-state'); await p.waitForSelector('#act:not([hidden]), #reveal:not([hidden])', { timeout: 40000 }); if (await p.isVisible('#give-up')) await p.click('#give-up'); await wait(p, 800);
  await hear(id + '-loss', p.locator('#hear-loss'), 'board-note'); await hear(id + '-young', p.locator('#hear-young'), 'board-note');
  for (const [n, root] of [['loss', '#board-words'], ['young', '#young-words']]) { const w = p.locator(root + ' .word'), k = await w.count(); for (let i = 0; i < Math.min(k, 6); i++) await hear(`${id}-word-${n}-${i}`, w.nth(i), 'board-note'); }
};
for (const id of await p.$$eval('#picker button', x => x.map(y => y.dataset.id))) { await p.click(`#picker [data-id="${id}"]`); await wait(p, 700); await all(id); }
await p.setInputFiles('#file', CLIPS + 'ten.wav'); await wait(p, 900); await p.click('#go'); await p.waitForSelector('#confirm:not([hidden])', { timeout: 60000 }); await wait(p, 300);
await p.click('#confirmed'); await wait(p, 200); await p.waitForFunction(() => document.querySelector('#work').hidden, null, { timeout: 60000 }); await wait(p, 900); await all('own');
await b.close();
