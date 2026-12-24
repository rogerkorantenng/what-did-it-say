// Captures what the page really sends to the speakers, for both versions of each announcement, and compares level and peak.
import { launch, open, log, wait, openLift } from './lib.mjs';
const b = await launch();
const tap = p => p.addInitScript(() => {
  const orig = AudioNode.prototype.connect;
  window.__got = []; let sink;
  AudioNode.prototype.connect = function (to, ...r) {
    if (to instanceof AudioDestinationNode) {
      if (!sink) { sink = this.context.createScriptProcessor(4096, 1, 1); sink.onaudioprocess = e => window.__got.push(new Float32Array(e.inputBuffer.getChannelData(0))); orig.call(sink, to); }
      orig.call(this, sink);
    }
    return orig.call(this, to, ...r);
  };
});
const level = p => p.evaluate(() => { let s = 0, n = 0, k = 0; for (const a of window.__got) for (const v of a) { if (v) { s += v * v; n++; } k = Math.max(k, Math.abs(v)); } window.__got = []; return { rms: n ? 10 * Math.log10(s / n) : null, peak: 20 * Math.log10(k), samples: n }; });
const p = await open(b, { before: tap });
for (const id of await p.$$eval('#picker button', x => x.map(y => y.dataset.id))) {
  await p.click(`#picker [data-id="${id}"]`); await wait(p, 800);
  await p.click('#play-before'); await wait(p, 11500); const A = await level(p);
  if (await p.isVisible('#give-up')) await p.click('#give-up'); await wait(p, 800);
  await openLift(p); await p.click('#do-lift'); await wait(p, 13000); const B = await level(p);
  log(id, 'before', JSON.stringify(A), 'after', JSON.stringify(B), 'rms change', (B.rms - A.rms).toFixed(2), 'peak change', (B.peak - A.peak).toFixed(2), B.peak > A.peak + .1 || B.rms > A.rms + .1 ? 'LOUDER' : 'ok');
}
await b.close();
