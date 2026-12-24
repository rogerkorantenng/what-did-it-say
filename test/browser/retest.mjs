// One check for each numbered fault in test/faults.md. Prints what is seen; read it against the fault list.
import { launch, open, shot, state, log, wait, text, openLift } from './lib.mjs';
const b = await launch();
const run = async (name, f) => { try { log('\n== ' + name); await f(); } catch (e) { log('FAILED', name, e.message.split('\n')[0]); } };
const brief = async p => { const s = await state(p); return JSON.stringify({ shown: s.shown, listen: s.listen, sound: s.sound, focus: s.focus, waiting: await p.isVisible('#waiting') }); };
// Everything the polite status region says, in order.
const ear = p => p.addInitScript(() => { window.__said = []; addEventListener('DOMContentLoaded', () => { for (const e of document.querySelectorAll('[role=status],[role=alert],[aria-live]')) new MutationObserver(() => { const t = e.textContent.trim(); if (t) window.__said.push(`${e.id}: ${t}`); }).observe(e, { childList: true, characterData: true, subtree: true }); }); });
const answer = async p => { await p.click('#read-gaps'); await p.waitForSelector('#act:not([hidden]), #reveal:not([hidden])'); if (await p.isVisible('#give-up')) await p.click('#give-up'); await wait(p, 900); };

await run('1 switch while playing', async () => {
  const p = await open(b); await wait(p, 600); await p.click('#play-before'); await wait(p, 1200);
  await p.click('#picker button:nth-child(2)'); await wait(p, 2500); log(await brief(p));
  await p.click('#play-before'); await p.click('#picker button:nth-child(1)'); await p.click('#picker button:nth-child(2)'); await p.click('#picker button:nth-child(1)'); await wait(p, 2500); log('quickly', await brief(p));
  await p.click('#play-before'); await wait(p, 1000); log('then plays', await brief(p));
});
await run('2 sound cannot load', async () => {
  const p = await open(b); await wait(p, 600); await p.context().setOffline(true); await p.click('#play-before'); await wait(p, 1500); log('offline', await brief(p)); await shot(p, 'offline-listen');
  await p.click('#picker button:nth-child(2)'); await wait(p, 800); log('offline switch', await brief(p));
  await p.context().setOffline(false); await p.click('#play-before'); await wait(p, 1200); log('online again', await brief(p));
  const q = await open(b, { before: p => p.route('**/before.*', r => r.fulfill({ status: 404, body: 'no' })) }); await q.click('#play-before'); await wait(q, 1500); log('404', await brief(q));
});
await run('3 4 5 6 7 12 13 words for each announcement', async () => {
  for (const [n, w] of [['d', 1366], ['m', 390]]) for (const i of [1, 2]) {
    const p = await open(b, { w, h: 844 }); await p.click(`#picker button:nth-child(${i})`); await wait(p, 600); await answer(p);
    if (n === 'd') for (const s of ['#reveal-h', '#reveal-sub', '#board-words', '#wrote', '#many', '#board-note', '#sign', '#sign-note']) log(s, '|', (await text(p, s)).replace(/\s+/g, ' '));
    await shot(p, `${n}-new-${i}-closed`, true); await openLift(p); await p.click('#do-lift'); await wait(p, 1700); await p.click('#do-lift'); await wait(p, 300);
    if (n === 'd') for (const s of ['#lift-verdict', '#lift-notes', '#lift-words', '#second']) log(s, '|', (await text(p, s)).replace(/\s+/g, ' '));
    await shot(p, `${n}-new-${i}-open`, true); log('overflow', (await state(p)).overflow, p.problems);
  }
});
await run('8 what a screen reader is told', async () => {
  const p = await open(b, { before: ear }); await wait(p, 600); await p.click('#play-before'); await wait(p, 11500); if (await p.isVisible('#give-up')) await p.click('#give-up'); await wait(p, 800);
  await p.click('.word >> nth=0'); await wait(p, 2500); await openLift(p); await p.click('#do-lift'); await wait(p, 2500); await p.click('#do-lift'); await wait(p, 500); log((await p.evaluate(() => window.__said)).join('\n'));
  const q = await open(b, { before: async p => { await ear(p); await p.route('**/before.*', r => r.abort()); } }); await q.click('#play-before'); await wait(q, 1200); log('failed load:', await q.evaluate(() => window.__said));
});
await run('9 slow question', async () => {
  const p = await open(b, { before: p => p.route('**/api/question', () => {}) }); await p.click('#read-gaps'); await wait(p, 1500); log(await brief(p)); await shot(p, 'qslow');
  await p.focus('#skip-question'); await p.keyboard.press('Enter'); await wait(p, 900); log('went on', await brief(p), await text(p, '#reveal-h'), '|', await text(p, '#reveal-sub')); await wait(p, 31000); log('after the time limit', await brief(p), await text(p, '#reveal-sub'));
  const q = await open(b, { before: p => p.route('**/api/question', () => {}) }); await q.click('#read-gaps'); await wait(q, 32500); log('waited it out', await brief(q), await text(q, '#reveal-sub'));
});
await run('10 no sample list', async () => {
  const p = await open(b, { before: p => p.route('**/samples/index.json', r => r.fulfill({ status: 404, body: 'no' })) }); await wait(p, 500); await shot(p, 'list404');
  log(await brief(p), await p.$$eval('#play-before,#read-gaps', x => x.map(e => [e.id, e.disabled]))); log(p.problems);
});
await run('11 key on phones', async () => {
  for (const w of [390, 320]) { const p = await open(b, { w, h: 844 }); log(w, await p.$$eval('#listen .key .pair', x => x.map(e => { const k = e.querySelector('.k').getBoundingClientRect(), r = document.createRange(); r.selectNodeContents(e.lastChild); const t = r.getClientRects()[0]; return Math.abs(k.top + k.height / 2 - (t.top + t.height / 2)) < 12 ? 'same line' : 'SPLIT'; }))); await shot(p, `key-${w}`); }
});
await b.close();
