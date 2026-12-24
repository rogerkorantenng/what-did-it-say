// The two-board page: every answer on every clip, both boards, every piece, the sign and its marks, switching part way.
import { launch, open, shot, log, wait, text } from './lib.mjs';
const b = await launch();
const run = async (name, f) => { try { log('\n== ' + name); await f(); } catch (e) { log('FAILED', name, e.message.split('\n')[0]); } };
const vis = p => p.evaluate(() => ['gaps', 'waiting', 'act', 'reveal', 'match', 'sign-wrap', 'own'].filter(i => document.getElementById(i)?.getClientRects().length).join(' '));
const one = async (p, s) => (await text(p, s)).replace(/\s+/g, ' ');
const btn = p => p.evaluate(() => ['play-before', 'hear-loss', 'hear-young'].map(i => i + '=' + document.getElementById(i).textContent.trim()).join(' ') + ' | ' + document.getElementById('sound-state').textContent + ' | note: ' + document.getElementById('board-note').textContent.slice(0, 60) + ' | focus ' + document.activeElement.id);
const over = p => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
const ids = [1, 2];
const ready = async (p, i) => { await wait(p, 500); await p.click(`#picker button:nth-child(${i})`); await wait(p, 700); };
const asked = p => p.waitForSelector('#act:not([hidden]), #reveal:not([hidden])', { timeout: 40000 });

for (const w of [1366, 1440]) for (const i of ids) await run(`clip ${i} at ${w}, by listening`, async () => {
  const p = await open(b, { w, h: 900 }); await ready(p, i); if (w === 1366) await shot(p, `p2-${i}-top`);
  await p.click('#play-before'); await wait(p, 1200); log(await btn(p)); await asked(p); await wait(p, 900);
  const n = await p.locator('.platform').count(); log('shown', await vis(p), '| question', n ? await one(p, '#act-h') : 'none', await p.$$eval('.platform', x => x.map(y => y.textContent))); await shot(p, `p2-${w}-${i}-ask`);
  if (n) { await p.click('#give-up'); await wait(p, 900); }
  for (const s of ['#reveal-h', '#reveal-sub', '#board-loss-h', '#loss-count', '#board-words', '#young-count', '#young-words', '#noise-alone', '#wrote', '#many', '#board-note', '#full', '#sign-check', '#sign-note']) if (w === 1366) log(s, '|', await one(p, s));
  log('sign |', await p.inputValue('#sign'), '| overflow', await over(p), p.problems); await shot(p, `p2-${w}-${i}-reveal`); await shot(p, `p2-${w}-${i}-full`, true);
  if (w === 1366) log('counts from the file', await p.evaluate(async i => { const l = await (await fetch('/samples/index.json')).json(), r = await (await fetch(`/samples/${l[i - 1].id}/result.json`)).json(); return { id: l[i - 1].id, words: r.words.length, loss: r.words.filter(x => x.before.lost).length, young: r.words.filter(x => x.normal.lost).length, heard: r.heard, listens: l[i - 1].listens }; }, i));
});
await run('every answer', async () => {
  for (const i of ids) for (let k = 0; k < 4; k++) {
    const p = await open(b); await ready(p, i); await p.click('#read-gaps'); await asked(p); await wait(p, 500);
    if (await p.locator('.platform').count() <= k) { await p.context().close(); break; }
    await p.locator('.platform').nth(k).click(); await wait(p, 800); log(i, k, await one(p, '#reveal-h'), '|', await one(p, '#reveal-sub'), '|', await btn(p)); if (!k) await shot(p, `p2-${i}-wrong-or-right`); await p.context().close();
  }
});
await run('boards and pieces', async () => {
  for (const i of ids) {
    const p = await open(b); await ready(p, i); await p.click('#read-gaps'); await asked(p); if (await p.isVisible('#give-up')) await p.click('#give-up'); await wait(p, 900);
    await p.click('#hear-loss'); await wait(p, 700); log('loss', await btn(p)); await p.click('#hear-young'); await wait(p, 700); log('young over loss', await btn(p)); await p.click('#hear-young'); await wait(p, 400); log('stopped', await btn(p));
    await p.click('#play-before'); await wait(p, 500); await p.click('#hear-loss'); await wait(p, 500); log('top then loss (same sound)', await btn(p)); await p.click('#hear-loss'); await wait(p, 600); log('loss again', await btn(p));
    for (const root of ['#board-words', '#young-words']) { const n = await p.locator(root + ' .word').count(), out = []; for (let k = 0; k < n; k++) { await p.locator(root + ' .word').nth(k).click(); await wait(p, 250); out.push((await one(p, '#board-note')).replace('Playing, ', '').slice(0, 24)); } log(root, n, out.join(' ; ')); }
    await wait(p, 3500); log('end', await btn(p)); log('note text now:', await one(p, '#board-note'));
    await p.fill('#sign', ''); log('empty sign |', await one(p, '#sign-check'), '| marks', await p.$$eval('#full mark', x => x.map(y => y.textContent)));
    await p.fill('#sign', await one(p, '#full')); log('full |', await one(p, '#sign-check')); await p.fill('#sign', 'xyz '.repeat(200)); log('length kept', (await p.inputValue('#sign')).length); await shot(p, `p2-${i}-sign`); await p.context().close();
  }
});
await run('switch part way', async () => {
  const p = await open(b); await ready(p, 1); await p.click('#play-before'); await wait(p, 800); await p.click('#picker button:nth-child(2)'); await wait(p, 1200); log('while playing', await vis(p), '|', await btn(p));
  await p.click('#read-gaps'); await asked(p); await wait(p, 500); await p.click('#picker button:nth-child(1)'); await wait(p, 1200); log('at the question', await vis(p), '|', await btn(p));
  await p.click('#read-gaps'); await asked(p); if (await p.isVisible('#give-up')) await p.click('#give-up'); await wait(p, 700); await p.click('#hear-young'); await wait(p, 500); await p.click('#picker button:nth-child(2)'); await wait(p, 1200); log('while a board plays', await vis(p), '|', await btn(p), p.problems);
});
await b.close();
