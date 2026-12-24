// Things going wrong: offline after load, missing samples, the question route failing or slow.
import { launch, open, shot, state, log, wait } from './lib.mjs';
const b = await launch();
const run = async (name, f) => { try { log('\n== ' + name); await f(); } catch (e) { log('FAILED', name, e.message.split('\n')[0]); } };

await run('offline after load', async () => {
  const p = await open(b); await wait(p, 800); await p.context().setOffline(true);
  await p.click('#play-before'); await wait(p, 1200); await shot(p, 'offline-listen'); log(JSON.stringify(await state(p)));
  await p.click('#picker button:nth-child(2)'); await wait(p, 1000); log('switch', JSON.stringify(await state(p)));
  await p.context().setOffline(false); await p.click('#play-before'); await wait(p, 1200); log('back online', JSON.stringify(await state(p)));
});
await run('one sample result 404', async () => {
  const p = await open(b, { before: p => p.route('**/samples/ferry-lifejackets/result.json', r => r.fulfill({ status: 404, body: 'no' })) });
  await p.click('#picker button:nth-child(2)'); await wait(p, 1000); await shot(p, 'sample404'); log(JSON.stringify(await state(p)));
});
await run('sound file 404', async () => {
  const p = await open(b, { before: p => p.route('**/before.wav', r => r.fulfill({ status: 404, body: 'no' })) });
  await p.click('#play-before'); await wait(p, 1500); await shot(p, 'wav404'); log(JSON.stringify(await state(p)));
});
await run('sample list 404', async () => {
  const p = await open(b, { before: p => p.route('**/samples/index.json', r => r.fulfill({ status: 404, body: 'no' })) });
  await shot(p, 'list404'); await p.click('#play-before'); await wait(p, 300); await p.click('#read-gaps'); await wait(p, 300); log(JSON.stringify(await state(p)), p.problems);
});
await run('question route 500', async () => {
  const p = await open(b, { before: p => p.route('**/api/question', r => r.fulfill({ status: 500, body: 'oops' })) });
  await p.click('#read-gaps'); await wait(p, 1000); await shot(p, 'q500'); log(JSON.stringify(await state(p)));
});
await run('question route never answers', async () => {
  const p = await open(b, { before: p => p.route('**/api/question', () => {}) });
  await p.click('#read-gaps');
  for (const t of [1, 5, 15, 28, 33]) { await wait(p, 1000 * (t === 1 ? 1 : t === 5 ? 4 : t === 15 ? 10 : t === 28 ? 13 : 5)); const s = await state(p); log(t + 's', s.shown, s.reveal, s.sub); if (t === 5) await shot(p, 'qslow'); }
});
await run('question slow, visitor carries on', async () => {
  const p = await open(b, { before: p => p.route('**/api/question', () => {}) });
  await p.click('#read-gaps'); await wait(p, 500); await p.click('#play-before'); await wait(p, 1500); log(JSON.stringify(await state(p)));
  await p.click('#picker button:nth-child(2)'); await wait(p, 500); log('can switch', JSON.stringify(await state(p)));
});
await b.close();
